from datetime import datetime, timezone
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import assert_agency_access
from app.models import Appointment, User
from app.schemas.appointment import AppointmentCancelRequest, AppointmentUpdateRequest
from app.services.appointment_guards import (
    acquire_agency_lock_and_expire,
    drop_competing_pending,
    has_active_appointment_conflict,
    has_blocked_slot_conflict,
)
from app.services.appointment_mailer import send_appointment_emails
from app.services.appointment_serializer import ensure_utc, serialize_appointment


def approve_appointment_service(appointment_id: int, current_user: User, db: Session) -> dict:
    """Emlakçı 'Onay Bekliyor' durumundaki talebi onaylar ve çakışan talepleri düşürür."""
    appt = db.get(Appointment, appointment_id)
    if appt is None:
        raise HTTPException(status_code=404, detail="Onaylanacak randevu talebi bulunamadı.")
    assert_agency_access(current_user, appt.agency_id)

    acquire_agency_lock_and_expire(db, appt.agency_id)
    db.refresh(appt)
    if appt.status != "ONAY_BEKLIYOR":
        raise HTTPException(
            status_code=400, detail=f"Bu randevu şu an '{appt.status}' durumunda olduğu için onaylanamaz."
        )

    req_start, req_end = ensure_utc(appt.start_time), ensure_utc(appt.end_time)
    if has_active_appointment_conflict(
        db, appt.agency_id, appt.advisor_name, req_start, req_end, exclude_id=appt.id
    ):
        appt.status = "DUSTU"
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Bu saat diliminde başka bir randevu zaten onaylanmış. Bu talep otomatik düşürüldü.",
        )

    appt.status = "AKTIF"
    dropped_appts = drop_competing_pending(db, appt, req_start, req_end)
    db.commit()
    db.refresh(appt)

    send_appointment_emails(db, appt, "APPROVED")
    for other in dropped_appts:
        send_appointment_emails(db, other, "DROPPED", "Aynı saat dilimine başka bir randevu onaylandı.")

    dropped_others = len(dropped_appts)
    suffix = f" Aynı saatteki {dropped_others} diğer bekleyen talep otomatik düşürüldü." if dropped_others > 0 else ""
    return {
        "message": f"Randevu talebi onaylandı ve takvime işlendi.{suffix}",
        "appointment": serialize_appointment(appt, db, include_meeting_notes=True),
        "dropped_competing_count": dropped_others,
    }


def cancel_appointment_service(
    appointment_id: int, payload: AppointmentCancelRequest | None, current_user: User, db: Session
) -> dict:
    """Randevuyu iptal eder (Randevuya 6 saatten az kaldıysa iptal engellenir)."""
    appt = db.get(Appointment, appointment_id)
    if appt is None:
        raise HTTPException(status_code=404, detail="Randevu kaydı bulunamadı.")

    is_owner_customer = bool(
        appt.customer_id is not None
        and current_user.customer_id is not None
        and int(current_user.customer_id) == int(appt.customer_id)
    )
    is_owner_agent = current_user.role == "AGENT" and int(current_user.agency_id or 0) == int(appt.agency_id)
    if not (is_owner_customer or is_owner_agent):
        raise HTTPException(status_code=403, detail="Yalnızca kendi randevunuzu iptal edebilirsiniz.")
    if appt.status in {"TAMAMLANDI", "IPTAL_EDILDI", "DUSTU"}:
        raise HTTPException(status_code=400, detail=f"Bu randevu '{appt.status}' durumunda olduğu için iptal edilemez.")
    if is_owner_agent and appt.status == "ONAY_BEKLIYOR":
        raise HTTPException(
            status_code=400, detail="Onay bekleyen randevu talepleri emlakçı tarafından reddedilemez veya iptal edilemez."
        )

    now_utc = datetime.now(timezone.utc)
    if (ensure_utc(appt.start_time) - now_utc).total_seconds() / 3600.0 < 6.0:
        raise HTTPException(
            status_code=400,
            detail="Randevu saatine 6 saatten az kaldığı için online iptal yapılamaz. Lütfen emlak ofisi ile iletişime geçiniz.",
        )

    appt.status = "IPTAL_EDILDI"
    appt.cancelled_by = "AGENT" if is_owner_agent else "CUSTOMER"
    appt.cancel_reason = (payload.reason or "").strip() if payload and payload.reason else ""
    appt.cancel_ack_dismissed = True if is_owner_agent else False
    appt.cancelled_at = now_utc
    db.commit()
    db.refresh(appt)
    send_appointment_emails(db, appt, "CANCELLED", appt.cancel_reason or "")
    return {
        "message": "Randevunuz iptal edildi ve danışman bilgilendirildi.",
        "appointment": serialize_appointment(appt, db, include_meeting_notes=is_owner_agent),
    }


def update_appointment_details_service(
    appointment_id: int, payload: AppointmentUpdateRequest, current_user: User, db: Session
) -> dict:
    """Takvim içinden randevu durumunu ve geçmiş randevu görüşme notunu günceller."""
    appt = db.get(Appointment, appointment_id)
    if appt is None:
        raise HTTPException(status_code=404, detail="Randevu kaydı bulunamadı.")
    assert_agency_access(current_user, appt.agency_id)

    now_utc = datetime.now(timezone.utc)
    start_utc, end_utc = ensure_utc(appt.start_time), ensure_utc(appt.end_time)
    became_cancelled, became_approved = False, False
    dropped_other_pending: list[Appointment] = []

    if payload.status and payload.status != appt.status:
        if appt.status in {"TAMAMLANDI", "IPTAL_EDILDI", "DUSTU"}:
            raise HTTPException(
                status_code=400,
                detail=f"Sonuçlanmış ('{appt.status}') durumdaki randevu '{payload.status}' durumuna geçirilemez.",
            )
        if payload.status not in {"AKTIF", "TAMAMLANDI", "IPTAL_EDILDI"}:
            raise HTTPException(status_code=400, detail=f"Geçersiz randevu durum geçişi: {payload.status}")

        if payload.status == "AKTIF" and appt.status != "AKTIF":
            if appt.status == "ONAY_BEKLIYOR":
                acquire_agency_lock_and_expire(db, appt.agency_id)
                db.refresh(appt)
                if appt.status != "ONAY_BEKLIYOR":
                    raise HTTPException(
                        status_code=400, detail=f"Bu randevu şu an '{appt.status}' durumunda olduğu için onaylanamaz."
                    )
            if has_active_appointment_conflict(
                db, appt.agency_id, appt.advisor_name, start_utc, end_utc, exclude_id=appt.id
            ):
                raise HTTPException(
                    status_code=409, detail="Bu saat diliminde danışmanın başka bir aktif randevusu bulunmaktadır."
                )
            if has_blocked_slot_conflict(db, appt.agency_id, appt.advisor_name, start_utc, end_utc):
                raise HTTPException(status_code=409, detail="Bu saat dilimi danışman için manuel olarak kapatılmıştır.")
            if appt.status == "ONAY_BEKLIYOR":
                dropped_other_pending = drop_competing_pending(db, appt, start_utc, end_utc)
                became_approved = True

        if payload.status == "IPTAL_EDILDI" and appt.status == "ONAY_BEKLIYOR":
            raise HTTPException(
                status_code=400, detail="Onay bekleyen randevu talepleri reddedilemez veya iptal edilemez."
            )
        if payload.status == "IPTAL_EDILDI" and appt.status == "AKTIF":
            if (start_utc - now_utc).total_seconds() / 3600.0 < 6.0:
                raise HTTPException(status_code=400, detail="Randevuya 6 saatten az kaldığı için iptal edilemez.")
            became_cancelled = True

        appt.status = payload.status
        if payload.status == "IPTAL_EDILDI":
            appt.cancelled_by = "AGENT"
            appt.cancel_ack_dismissed = True
            appt.cancelled_at = now_utc

    if payload.meeting_notes is not None:
        cleaned_notes = payload.meeting_notes.strip()
        if len(cleaned_notes) > 1000:
            raise HTTPException(status_code=400, detail="Görüşme notu en fazla 1000 karakter olabilir.")
        if cleaned_notes and start_utc > now_utc and appt.status != "TAMAMLANDI":
            raise HTTPException(
                status_code=400,
                detail="Görüşme notu yalnızca tarihi geçmiş veya tamamlanmış randevulara eklenebilir.",
            )
        appt.meeting_notes = cleaned_notes

    db.commit()
    db.refresh(appt)
    if became_approved:
        send_appointment_emails(db, appt, "APPROVED")
        for other in dropped_other_pending:
            send_appointment_emails(db, other, "DROPPED", "Aynı saat dilimine başka bir randevu onaylandı.")
    if became_cancelled:
        send_appointment_emails(db, appt, "CANCELLED")
    return {
        "message": "Randevu bilgileri güncellendi.",
        "appointment": serialize_appointment(appt, db, include_meeting_notes=True),
    }

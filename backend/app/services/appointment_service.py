from datetime import datetime, timezone
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import assert_agency_access
from app.core.validators import validate_tc_identity_no
from app.models import (
    Agency,
    Appointment,
    ChatMessage,
    ChatThread,
    Customer,
    Property,
    User,
)
from app.schemas.appointment import AppointmentCreateRequest
from app.services.appointment_guards import (
    acquire_agency_lock_and_expire,
    has_active_appointment_conflict,
    has_blocked_slot_conflict,
)
from app.services.appointment_mailer import send_appointment_emails
from app.services.appointment_serializer import (
    ISTANBUL_TZ,
    ensure_utc,
    serialize_appointment,
)


def _resolve_appointment_customer(
    payload: AppointmentCreateRequest, current_user: User, is_agent_manual: bool, db: Session
) -> tuple[int, str]:
    customer_display_name = (payload.customer_name or "").strip()

    if is_agent_manual and payload.customer_id:
        existing_crm = db.get(Customer, payload.customer_id)
        if existing_crm is None or (
            existing_crm.agency_id is not None and existing_crm.agency_id != payload.agency_id
        ):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Seçilen CRM müşterisi ofisinizde bulunamadı."
            )
        return existing_crm.id, f"{existing_crm.first_name} {existing_crm.last_name}".strip()

    tc_ok, cleaned_tc, tc_err = validate_tc_identity_no(payload.tc_identity_no or "")
    if not tc_ok:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"{tc_err}")

    if is_agent_manual:
        tc_match = db.scalar(
            select(Customer)
            .where(Customer.agency_id == payload.agency_id, Customer.tc_identity_no == cleaned_tc)
            .order_by(Customer.id.asc())
        )
        if tc_match is not None:
            if payload.customer_phone and payload.customer_phone.strip():
                tc_match.mobile_phone = payload.customer_phone.strip()
            tc_match.is_tc_verified = True
            return tc_match.id, customer_display_name

        parts = customer_display_name.split()
        new_cust = Customer(
            agency_id=payload.agency_id,
            first_name=parts[0] if parts else "Müşteri",
            last_name=" ".join(parts[1:]) if len(parts) > 1 else "Kaydı",
            mobile_phone=(payload.customer_phone or "").strip(),
            tc_identity_no=cleaned_tc,
            is_tc_verified=True,
            customer_type="ALICI",
            source="MANUEL_RANDEVU",
            notes="Danışman manuel randevu oluştururken kaydedildi.",
        )
        db.add(new_cust)
        db.flush()
        return new_cust.id, customer_display_name

    customer_id: int | None = None
    if current_user.customer_id:
        existing_cust = db.get(Customer, current_user.customer_id)
        if existing_cust is not None:
            customer_id = existing_cust.id
            if existing_cust.agency_id is None:
                existing_cust.agency_id = payload.agency_id
            if payload.customer_phone and payload.customer_phone.strip():
                existing_cust.mobile_phone = payload.customer_phone.strip()
            existing_cust.tc_identity_no = cleaned_tc
            existing_cust.is_tc_verified = True

    if customer_id is None:
        parts = (customer_display_name or current_user.full_name or "").split()
        new_cust = Customer(
            agency_id=payload.agency_id,
            first_name=parts[0] if parts else "Müşteri",
            last_name=" ".join(parts[1:]) if len(parts) > 1 else "Kaydı",
            mobile_phone=(payload.customer_phone or current_user.phone or "").strip(),
            email=current_user.email,
            tc_identity_no=cleaned_tc,
            is_tc_verified=True,
            customer_type="ALICI",
            source="ONLINE_RANDEVU",
            notes="İlan detay sayfasından T.C. doğrulamalı randevu oluşturdu.",
        )
        db.add(new_cust)
        db.flush()
        customer_id = new_cust.id
        current_user.customer_id = customer_id

    return customer_id, customer_display_name


def create_appointment_service(
    payload: AppointmentCreateRequest, current_user: User, db: Session
) -> dict:
    """Müşteri randevu talebi (ONAY_BEKLIYOR) veya emlakçı manuel randevusu (AKTIF) oluşturur."""
    is_agent_manual = current_user.role == "AGENT"
    if is_agent_manual:
        assert_agency_access(current_user, payload.agency_id)
    elif payload.user_id and int(payload.user_id) != int(current_user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Başka bir kullanıcı adına randevu oluşturamazsınız."
        )

    acquire_agency_lock_and_expire(db, payload.agency_id)

    agency = db.get(Agency, payload.agency_id)
    if agency is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Emlak ofisi bulunamadı.")

    prop_obj: Property | None = None
    if payload.property_id:
        prop_obj = db.get(Property, payload.property_id)
        if prop_obj is None or prop_obj.status != "AKTIF":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Yalnızca aktif durumdaki ilanlar için randevu oluşturulabilir.",
            )

    req_start = ensure_utc(payload.start_time)
    req_end = ensure_utc(payload.end_time)
    if req_end <= req_start:
        raise HTTPException(status_code=400, detail="Bitiş saati başlangıç saatinden sonra olmalıdır.")
    if req_start <= datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="Geçmiş tarih veya saat için randevu oluşturulamaz.")

    if not is_agent_manual and agency.break_start_hour is not None and agency.break_end_hour is not None:
        req_start_hour = req_start.astimezone(ISTANBUL_TZ).hour
        if agency.break_start_hour <= req_start_hour < agency.break_end_hour:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Seçilen saat dilimi ofis mola / öğle arası saatleri içerisindedir. Lütfen farklı bir saat seçiniz.",
            )

    cleaned_advisor = (payload.advisor_name or "").strip() or (
        agency.authorized_person if agency else "Selim Karahan"
    )
    if has_active_appointment_conflict(db, payload.agency_id, cleaned_advisor, req_start, req_end):
        raise HTTPException(
            status_code=400,
            detail="Seçilen saat diliminde danışmanın başka bir onaylı randevusu bulunmaktadır. Lütfen farklı bir saat seçiniz.",
        )
    if has_blocked_slot_conflict(db, payload.agency_id, cleaned_advisor, req_start, req_end):
        raise HTTPException(
            status_code=400,
            detail="Seçilen saat dilimi emlak ofisi tarafından kapatılmıştır. Lütfen farklı bir saat seçiniz.",
        )

    customer_id, customer_display_name = _resolve_appointment_customer(
        payload, current_user, is_agent_manual, db
    )

    if not is_agent_manual:
        pending_count = len(
            db.scalars(
                select(Appointment).where(
                    Appointment.agency_id == payload.agency_id,
                    Appointment.customer_id == customer_id,
                    Appointment.status == "ONAY_BEKLIYOR",
                )
            ).all()
        )
        if pending_count >= 3:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    "Aynı emlak ofisinde aynı anda en fazla 3 adet onay bekleyen "
                    "randevu talebiniz olabilir. Mevcut taleplerinizin sonuçlanmasını bekleyin."
                ),
            )

    appt = Appointment(
        agency_id=payload.agency_id,
        property_id=payload.property_id,
        customer_id=customer_id,
        advisor_name=cleaned_advisor,
        appointment_type=payload.appointment_type or "FIZIKI",
        purpose=payload.purpose or "ILAN_GOSTERIMI",
        start_time=req_start,
        end_time=req_end,
        status="AKTIF" if is_agent_manual else "ONAY_BEKLIYOR",
        meeting_notes="",
    )
    db.add(appt)
    db.flush()

    thread = ChatThread(
        agency_id=payload.agency_id,
        customer_id=customer_id,
        property_id=payload.property_id,
        appointment_id=appt.id,
        advisor_name=cleaned_advisor,
        thread_type="APPOINTMENT",
        subject=prop_obj.title if prop_obj else f"{agency.name} — Gösterim Randevusu",
    )
    db.add(thread)
    db.flush()

    welcome_text = (
        f"Merhaba {customer_display_name}, "
        f"{prop_obj.title if prop_obj else 'gayrimenkul gösterim'} için manuel randevunuz oluşturuldu."
        if is_agent_manual
        else (
            f"Merhaba {customer_display_name}, "
            f"{prop_obj.title if prop_obj else 'gayrimenkul gösterim'} randevu talebiniz alındı "
            f"(Onay Bekliyor). Danışmanınız onayladığında bilgilendirileceksiniz."
        )
    )
    db.add(
        ChatMessage(
            thread_id=thread.id, sender_role="AGENT", sender_name=cleaned_advisor, content=welcome_text
        )
    )

    raw_customer_note = (
        getattr(payload, "customer_note", None)
        or getattr(payload, "notes", None)
        or payload.meeting_notes
        or ""
    ).strip()[:250]
    if raw_customer_note:
        db.add(
            ChatMessage(
                thread_id=thread.id,
                sender_role="AGENT" if is_agent_manual else "CUSTOMER",
                sender_name=cleaned_advisor if is_agent_manual else (customer_display_name or "Müşteri"),
                content=f"Randevu Notu: {raw_customer_note}",
            )
        )

    db.commit()
    db.refresh(appt)
    send_appointment_emails(db, appt, "APPROVED" if is_agent_manual else "REQUESTED")
    return {
        "message": (
            "Manuel randevu oluşturuldu ve takvime işlendi."
            if is_agent_manual
            else "Randevu talebiniz 'Onay Bekliyor' durumunda emlak ofisine iletildi."
        ),
        "appointment": serialize_appointment(appt, db, include_meeting_notes=is_agent_manual),
        "thread_id": thread.id,
    }

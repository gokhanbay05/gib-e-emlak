from datetime import datetime, time, timedelta, timezone
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import assert_agency_access
from app.models import Agency, Appointment, BlockedSlot, Customer, User
from app.schemas.appointment import BlockedSlotCreateRequest
from app.services.appointment_mailer import (
    expire_stale_pending_appointments,
    send_appointment_emails,
)
from app.services.appointment_serializer import (
    ISTANBUL_TZ,
    WORKING_START_HOUR,
    ensure_utc,
    parse_iso_date,
    serialize_appointment,
    serialize_blocked_slot,
    serialize_public_slot_appointment,
)


def get_calendar_overview_service(
    *,
    agency_id: int,
    customer_id: int | None,
    advisor_name: str | None,
    start_date: str | None,
    end_date: str | None,
    current_user: User | None,
    db: Session,
) -> dict:
    """Seçilen emlak işletmesinin/danışmanın randevularını ve manuel kapalı saatlerini getirir."""
    expire_stale_pending_appointments(db)
    if customer_id is not None:
        if current_user is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Randevularınızı görüntülemek için oturum açmalısınız.",
            )
        if current_user.role == "CUSTOMER" and int(current_user.customer_id or 0) != int(customer_id):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Başka müşterilerin randevu bilgilerini görüntüleyemezsiniz.",
            )
        if current_user.role == "AGENT":
            assert_agency_access(current_user, agency_id)

    range_start: datetime | None = None
    range_end: datetime | None = None
    if start_date:
        parsed_start = parse_iso_date(start_date, "start_date")
        range_start = datetime.combine(parsed_start, time.min, tzinfo=ISTANBUL_TZ).astimezone(
            timezone.utc
        )
    if end_date:
        parsed_end = parse_iso_date(end_date, "end_date")
        range_end = datetime.combine(parsed_end, time.max, tzinfo=ISTANBUL_TZ).astimezone(
            timezone.utc
        )
    if range_start and range_end and range_end < range_start:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Bitiş tarihi başlangıç tarihinden önce olamaz.",
        )

    appt_stmt = select(Appointment).order_by(Appointment.start_time.asc())
    if customer_id is not None:
        appt_stmt = appt_stmt.where(Appointment.customer_id == customer_id)
        if current_user and current_user.role == "AGENT":
            appt_stmt = appt_stmt.where(Appointment.agency_id == agency_id)
    else:
        appt_stmt = appt_stmt.where(Appointment.agency_id == agency_id)

    slot_stmt = (
        select(BlockedSlot)
        .where(BlockedSlot.agency_id == (agency_id if agency_id > 0 else 1))
        .order_by(BlockedSlot.start_time.asc())
    )
    if advisor_name and advisor_name.strip() and advisor_name.strip() != "ALL":
        adv = advisor_name.strip()
        appt_stmt = appt_stmt.where(Appointment.advisor_name == adv)
        slot_stmt = slot_stmt.where(BlockedSlot.advisor_name == adv)

    all_appointments = list(db.scalars(appt_stmt).all())
    all_slots = list(db.scalars(slot_stmt).all())

    agency_obj = db.get(Agency, agency_id if agency_id > 0 else 1)
    work_start = agency_obj.work_start_hour if agency_obj else WORKING_START_HOUR
    work_end = agency_obj.work_end_hour if agency_obj else 18
    work_days_str = (
        agency_obj.working_days
        if agency_obj and agency_obj.working_days
        else "Pzt,Sal,Çar,Per,Cum,Cmt"
    )
    work_days = [d.strip() for d in work_days_str.split(",") if d.strip()]

    def _in_range(start_dt: datetime, end_dt: datetime) -> bool:
        s_utc = ensure_utc(start_dt)
        e_utc = ensure_utc(end_dt)
        if range_start and e_utc <= range_start:
            return False
        if range_end and s_utc >= range_end + timedelta(microseconds=1):
            return False
        return True

    filtered_appointments = [
        appt for appt in all_appointments if _in_range(appt.start_time, appt.end_time)
    ]
    filtered_slots = [
        slot for slot in all_slots if _in_range(slot.start_time, slot.end_time)
    ]

    is_owning_agent = bool(
        current_user
        and current_user.role == "AGENT"
        and int(current_user.agency_id or 0) == int(agency_id)
    )
    is_owning_customer = bool(
        customer_id is not None
        and current_user
        and int(current_user.customer_id or 0) == int(customer_id)
    )
    can_view_details = is_owning_agent or is_owning_customer

    return {
        "agency_id": agency_id,
        "appointments": [
            serialize_appointment(appt, db, include_meeting_notes=is_owning_agent)
            if can_view_details
            else serialize_public_slot_appointment(appt)
            for appt in filtered_appointments
        ],
        "blocked_slots": [
            serialize_blocked_slot(slot, include_reason=is_owning_agent)
            for slot in filtered_slots
        ],
        "counts": {
            "total_appointments": len(filtered_appointments),
            "pending_appointments": sum(1 for a in filtered_appointments if a.status == "ONAY_BEKLIYOR"),
            "active_appointments": sum(1 for a in filtered_appointments if a.status == "AKTIF"),
            "completed_appointments": sum(1 for a in filtered_appointments if a.status == "TAMAMLANDI"),
            "cancelled_appointments": sum(1 for a in filtered_appointments if a.status == "IPTAL_EDILDI"),
            "dropped_appointments": sum(1 for a in filtered_appointments if a.status == "DUSTU"),
            "blocked_slots_count": len(filtered_slots),
        },
        "working_hours": {
            "start_hour": work_start,
            "end_hour": work_end,
            "break_start_hour": agency_obj.break_start_hour if agency_obj else None,
            "break_end_hour": agency_obj.break_end_hour if agency_obj else None,
            "working_days": work_days,
        },
    }


def list_blocked_slots_service(
    agency_id: int | None, current_user: User | None, db: Session
) -> dict:
    """Emlakçının manuel olarak kapattığı saat dilimlerini listeler (FR-5.2 / NFR-5.3)."""
    stmt = select(BlockedSlot).order_by(BlockedSlot.start_time.asc())
    if agency_id is not None:
        stmt = stmt.where(BlockedSlot.agency_id == agency_id)
    slots = list(db.scalars(stmt).all())
    return {
        "blocked_slots": [
            serialize_blocked_slot(
                slot,
                include_reason=bool(
                    current_user
                    and current_user.role == "AGENT"
                    and current_user.agency_id is not None
                    and int(current_user.agency_id) == int(slot.agency_id)
                ),
            )
            for slot in slots
        ]
    }


def create_blocked_slot_service(
    payload: BlockedSlotCreateRequest, current_user: User, db: Session
) -> dict:
    """Belirtilen saat aralığını manuel kapatır; çakışan aktif randevu varsa engeller (BR-06)."""
    assert_agency_access(current_user, payload.agency_id)
    agency = db.get(Agency, payload.agency_id)
    if agency is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Emlak işletmesi bulunamadı."
        )

    req_start = ensure_utc(payload.start_time)
    req_end = ensure_utc(payload.end_time)
    if req_end <= req_start:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "message": "Bitiş saati başlangıç saatinden sonra olmalıdır.",
                "field_errors": {"end_time": "Bitiş saati başlangıç saatinden sonra olmalıdır."},
            },
        )

    cleaned_advisor = (
        (payload.advisor_name or "").strip()
        or (agency.authorized_person or "").strip()
        or (current_user.full_name or "").strip()
    )

    active_appointments = list(
        db.scalars(
            select(Appointment)
            .where(
                Appointment.agency_id == payload.agency_id,
                Appointment.status == "AKTIF",
                Appointment.advisor_name == cleaned_advisor,
            )
            .order_by(Appointment.start_time.asc())
        ).all()
    )

    display_tz = payload.start_time.tzinfo or timezone.utc
    for existing in active_appointments:
        existing_start = ensure_utc(existing.start_time)
        existing_end = ensure_utc(existing.end_time)
        if existing_start < req_end and existing_end > req_start:
            customer = existing.customer or (
                db.get(Customer, existing.customer_id)
                if existing.customer_id is not None
                else None
            )
            customer_name = (
                f"{customer.first_name} {customer.last_name}".strip()
                if customer
                else "Anonim Müşteri (Silindi)"
            )
            start_str = existing_start.astimezone(display_tz).strftime("%d.%m.%Y %H:%M")
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={
                    "message": (
                        f"Seçilen saat aralığında aktif bir müşteri randevusu "
                        f"({customer_name} — {start_str}) bulunduğu için bu saat dilimi manuel kapatılamaz."
                    ),
                    "field_errors": {
                        "start_time": "Bu saat diliminde aktif müşteri randevusu mevcuttur."
                    },
                },
            )

    existing_slots = list(
        db.scalars(
            select(BlockedSlot)
            .where(
                BlockedSlot.agency_id == payload.agency_id,
                BlockedSlot.advisor_name == cleaned_advisor,
            )
            .order_by(BlockedSlot.start_time.asc())
        ).all()
    )
    for slot in existing_slots:
        if ensure_utc(slot.start_time) < req_end and ensure_utc(slot.end_time) > req_start:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={
                    "message": "Seçilen saat aralığı bu danışman için zaten manuel olarak kapatılmış durumda.",
                    "field_errors": {
                        "start_time": "Bu saat diliminde mevcut bir manuel kapatma kaydı bulunmaktadır."
                    },
                },
            )

    cleaned_reason = (payload.reason or "").strip() or "Emlakçı Manuel Kapattı"
    repeat_mode = (payload.repeat_mode or "NONE").strip().upper()
    repeat_count = max(1, min(14, int(payload.repeat_count or 1)))
    if repeat_mode not in {"NONE", "DAILY", "WEEKLY"}:
        repeat_mode = "NONE"
    if repeat_mode == "NONE":
        repeat_count = 1

    day_step = 1 if repeat_mode == "DAILY" else (7 if repeat_mode == "WEEKLY" else 0)
    created_slots: list[BlockedSlot] = []
    dropped_pending_appts: list[Appointment] = []

    pending_appts = list(
        db.scalars(
            select(Appointment).where(
                Appointment.agency_id == payload.agency_id,
                Appointment.status == "ONAY_BEKLIYOR",
                Appointment.advisor_name == cleaned_advisor,
            )
        ).all()
    )

    for idx in range(repeat_count):
        delta = timedelta(days=idx * day_step)
        cur_start = req_start + delta
        cur_end = req_end + delta

        if idx > 0:
            has_appt_conflict = any(
                ensure_utc(a.start_time) < cur_end and ensure_utc(a.end_time) > cur_start
                for a in active_appointments
            )
            has_slot_conflict = any(
                ensure_utc(s.start_time) < cur_end and ensure_utc(s.end_time) > cur_start
                for s in existing_slots
            )
            if has_appt_conflict or has_slot_conflict:
                continue

        for pend in pending_appts:
            if (
                pend.status == "ONAY_BEKLIYOR"
                and ensure_utc(pend.start_time) < cur_end
                and ensure_utc(pend.end_time) > cur_start
            ):
                pend.status = "DUSTU"
                dropped_pending_appts.append(pend)

        new_slot = BlockedSlot(
            agency_id=payload.agency_id,
            advisor_name=cleaned_advisor,
            start_time=cur_start,
            end_time=cur_end,
            reason=cleaned_reason,
        )
        db.add(new_slot)
        created_slots.append(new_slot)

    db.commit()
    for s in created_slots:
        db.refresh(s)
    for pend in dropped_pending_appts:
        send_appointment_emails(
            db,
            pend,
            "DROPPED",
            "Seçilen saat dilimi emlak ofisi tarafından manuel kapatıldığı için bekleyen talebiniz düştü.",
        )

    dropped_pending = len(dropped_pending_appts)
    extra_msg = (
        f" ({dropped_pending} bekleyen talep otomatik düşürüldü.)"
        if dropped_pending > 0
        else ""
    )
    return {
        "message": f"{len(created_slots)} adet saat dilimi takvimde manuel olarak kapatıldı.{extra_msg}",
        "blocked_slot": serialize_blocked_slot(created_slots[0]),
        "created_count": len(created_slots),
        "dropped_pending": dropped_pending,
    }


def delete_blocked_slot_service(slot_id: int, current_user: User, db: Session) -> dict:
    """Manuel olarak kapatılmış bir saat diliminin kilidini açar."""
    slot = db.get(BlockedSlot, slot_id)
    if slot is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Manuel kapatılmış saat dilimi kaydı bulunamadı.",
        )
    assert_agency_access(current_user, slot.agency_id)
    db.delete(slot)
    db.commit()
    return {
        "message": "Manuel kapatılan saat dilimi tekrar müsait duruma getirildi.",
        "deleted_id": slot_id,
    }

from datetime import date, datetime, time, timedelta, timezone
try:
    from zoneinfo import ZoneInfo

    ISTANBUL_TZ = ZoneInfo("Europe/Istanbul")
except Exception:
    ISTANBUL_TZ = timezone(timedelta(hours=3))
from fastapi import APIRouter, Body, Depends, HTTPException, Query, status
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.mailer import send_appointment_notification_email
from app.core.security import (
    assert_agency_access,
    get_current_user,
    get_optional_user,
    require_agent,
)
from app.core.validators import validate_tc_identity_no
from app.models import (
    Agency,
    Appointment,
    BlockedSlot,
    ChatMessage,
    ChatThread,
    Customer,
    Property,
    User,
)
from app.schemas.appointment import (
    AppointmentCancelRequest,
    AppointmentCreateRequest,
    AppointmentUpdateRequest,
    BlockedSlotCreateRequest,
)

router = APIRouter(
    prefix="/api/appointments",
    tags=["Randevu Takvimi & Saat Kapatma"],
)

WORKING_START_HOUR = 9
WORKING_END_HOUR = 21


def _ensure_utc(dt: datetime) -> datetime:
    """Naive veya farklı zaman dilimindeki datetime nesnesini UTC'ye normalize eder."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _parse_iso_date(value: str, param_name: str) -> date:
    """YYYY-MM-DD biçimindeki tarih parametresini doğrular ve çözümler."""
    try:
        return date.fromisoformat(value.strip())
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "message": f"{param_name} parametresi YYYY-AA-GG formatında olmalıdır.",
                "field_errors": {param_name: "Geçersiz tarih formatı (YYYY-AA-GG)."},
            },
        ) from exc


def _send_appointment_emails(
    db: Session, appt: Appointment, event: str, extra_note: str = ""
) -> None:
    """Randevu talep, onay, iptal ve otomatik düşme durumlarında ilgili taraflara e-posta gönderir."""
    try:
        customer = appt.customer or (
            db.get(Customer, appt.customer_id) if appt.customer_id is not None else None
        )
        agency = appt.agency or db.get(Agency, appt.agency_id)
        prop = appt.property_item or (
            db.get(Property, appt.property_id) if appt.property_id else None
        )
        cust_name = (
            f"{customer.first_name} {customer.last_name}".strip()
            if customer
            else "Müşteri"
        )
        cust_email = (customer.email or "").strip() if customer else ""
        if not cust_email and customer:
            linked_u = db.scalar(
                select(User).where(User.customer_id == customer.id).limit(1)
            )
            if linked_u and linked_u.email:
                cust_email = linked_u.email.strip()

        agent_user = db.scalar(
            select(User)
            .where(
                User.agency_id == appt.agency_id,
                User.role == "AGENT",
            )
            .order_by(User.id.asc())
            .limit(1)
        )
        agent_email = (agent_user.email or "").strip() if agent_user else ""
        agent_name = appt.advisor_name or (
            agency.authorized_person if agency else "Danışman"
        )

        tr_tz = timezone(timedelta(hours=3))
        start_tr = _ensure_utc(appt.start_time).astimezone(tr_tz).strftime(
            "%d.%m.%Y %H:%M"
        )
        details = [
            ("Tarih / Saat (TSİ)", start_tr),
            ("Emlak Ofisi", agency.name if agency else "-"),
            ("Danışman", agent_name),
            ("Müşteri", cust_name),
            ("İlan", prop.title if prop else "Genel Görüşme"),
            ("Görüşme Tipi", "Fiziki" if appt.appointment_type == "FIZIKI" else "Telefon / Online"),
        ]
        if extra_note:
            details.append(("Açıklama", extra_note))

        if event == "REQUESTED":
            if cust_email:
                send_appointment_notification_email(
                    to_email=cust_email,
                    recipient_name=cust_name,
                    subject="GİB e-Emlak — Randevu Talebiniz Alındı (Onay Bekliyor)",
                    heading="Randevu Talebiniz İletildi",
                    intro="randevu talebiniz 'Onay Bekliyor' durumunda emlak ofisine iletildi.",
                    details=details,
                )
            if agent_email:
                send_appointment_notification_email(
                    to_email=agent_email,
                    recipient_name=agent_name,
                    subject="GİB e-Emlak — Yeni Randevu Talebi (Onay Bekliyor)",
                    heading="Yeni Randevu Talebi",
                    intro="takviminize yeni bir müşteri randevu talebi geldi. Panelden onaylayabilirsiniz.",
                    details=details,
                )
        elif event == "APPROVED" and cust_email:
            send_appointment_notification_email(
                to_email=cust_email,
                recipient_name=cust_name,
                subject="GİB e-Emlak — Randevunuz Onaylandı",
                heading="Randevunuz Onaylandı",
                intro="randevu talebiniz emlak danışmanı tarafından onaylandı.",
                details=details,
            )
        elif event == "CANCELLED":
            if cust_email:
                send_appointment_notification_email(
                    to_email=cust_email,
                    recipient_name=cust_name,
                    subject="GİB e-Emlak — Randevu İptal Bildirimi",
                    heading="Randevunuz İptal Edildi",
                    intro="aşağıdaki randevu kaydı iptal edilmiştir.",
                    details=details,
                )
            if agent_email:
                send_appointment_notification_email(
                    to_email=agent_email,
                    recipient_name=agent_name,
                    subject="GİB e-Emlak — Randevu İptal Bildirimi",
                    heading="Randevu İptal Edildi",
                    intro="aşağıdaki müşteri randevusu iptal edilmiştir.",
                    details=details,
                )
        elif event == "DROPPED" and cust_email:
            send_appointment_notification_email(
                to_email=cust_email,
                recipient_name=cust_name,
                subject="GİB e-Emlak — Randevu Talebiniz Zaman Aşımına Uğradı / Düştü",
                heading="Randevu Talebiniz Düştü",
                intro="bekleyen randevu talebiniz otomatik olarak düşürüldü. Uygun başka bir saat diliminden yeni talep oluşturabilirsiniz.",
                details=details,
            )
    except Exception:
        pass


def _expire_stale_pending_appointments(db: Session, commit: bool = True) -> int:
    """Randevu saatine 6 saatten az kalıp hâlâ onaylanmayan talepleri otomatik DUSTU yapar."""
    now_utc = datetime.now(timezone.utc)
    cutoff = now_utc + timedelta(hours=6)
    pending_list = list(
        db.scalars(
            select(Appointment).where(Appointment.status == "ONAY_BEKLIYOR")
        ).all()
    )
    dropped_appts: list[Appointment] = []
    for appt in pending_list:
        if _ensure_utc(appt.start_time) <= cutoff:
            appt.status = "DUSTU"
            dropped_appts.append(appt)
    if dropped_appts:
        if commit:
            db.commit()
        else:
            db.flush()
        for appt in dropped_appts:
            _send_appointment_emails(
                db, appt, "DROPPED", "Randevu saatine 6 saat kala onaylanmadığı için düştü."
            )
    return len(dropped_appts)


def serialize_appointment(
    appt: Appointment, db: Session, include_meeting_notes: bool = True
) -> dict:
    """Randevu modelini müşteri, emlak ve BR-07 iptal uygunluğu alanlarıyla serileştirir."""
    customer = appt.customer or (
        db.get(Customer, appt.customer_id) if appt.customer_id is not None else None
    )
    prop = appt.property_item or (
        db.get(Property, appt.property_id) if appt.property_id else None
    )
    agency = appt.agency or db.get(Agency, appt.agency_id)

    start_utc = _ensure_utc(appt.start_time)
    end_utc = _ensure_utc(appt.end_time)
    now_utc = datetime.now(timezone.utc)
    hours_until_start = round((start_utc - now_utc).total_seconds() / 3600.0, 2)
    can_cancel = appt.status in {"AKTIF", "ONAY_BEKLIYOR"} and hours_until_start >= 6.0

    customer_name = (
        f"{customer.first_name} {customer.last_name}".strip()
        if appt.customer_id is not None and customer is not None
        else "Anonim Müşteri (Silindi)"
    )
    property_location = (
        f"{prop.neighborhood}, {prop.district} / {prop.city}" if prop else ""
    )

    return {
        "id": appt.id,
        "agency_id": appt.agency_id,
        "agency_name": agency.name if agency else "",
        "property_id": appt.property_id,
        "property_title": prop.title if prop else "",
        "property_location": property_location,
        "customer_id": appt.customer_id,
        "customer_name": customer_name,
        "customer_phone": customer.mobile_phone if customer else "",
        "customer_email": (customer.email or "") if customer else "",
        "customer_type": customer.customer_type if customer else "",
        "advisor_name": appt.advisor_name or "Selim Karahan",
        "appointment_type": appt.appointment_type,
        "purpose": appt.purpose,
        "start_time": start_utc.isoformat(),
        "end_time": end_utc.isoformat(),
        "status": appt.status,
        "meeting_notes": (appt.meeting_notes or "") if include_meeting_notes else "",
        "rating_dismissed": bool(appt.rating_dismissed),
        "rating_submitted": bool(appt.rating_submitted),
        "cancelled_by": appt.cancelled_by or "",
        "cancel_reason": appt.cancel_reason or "",
        "cancelled_at": (
            _ensure_utc(appt.cancelled_at).isoformat() if appt.cancelled_at else None
        ),
        "can_cancel": can_cancel,
        "hours_until_start": hours_until_start,
        "created_at": (
            _ensure_utc(appt.created_at).isoformat() if appt.created_at else ""
        ),
    }


def serialize_blocked_slot(slot: BlockedSlot, include_reason: bool = True) -> dict:
    """Manuel kapatılmış saat dilimi kaydını JSON sözlüğüne dönüştürür."""
    return {
        "id": slot.id,
        "agency_id": slot.agency_id,
        "advisor_name": slot.advisor_name or "Selim Karahan",
        "start_time": _ensure_utc(slot.start_time).isoformat(),
        "end_time": _ensure_utc(slot.end_time).isoformat(),
        "reason": slot.reason if include_reason else "",
        "created_at": (
            _ensure_utc(slot.created_at).isoformat() if slot.created_at else ""
        ),
    }


def _serialize_public_slot_appointment(appt: Appointment) -> dict:
    """Ziyaretçi/diğer müşteriler için PII içermeyen yalnızca dolu saat dilimi döner."""
    start_utc = _ensure_utc(appt.start_time)
    end_utc = _ensure_utc(appt.end_time)
    return {
        "id": appt.id,
        "agency_id": appt.agency_id,
        "agency_name": "",
        "property_id": None,
        "property_title": "",
        "property_location": "",
        "customer_id": 0,
        "customer_name": "",
        "customer_phone": "",
        "customer_type": "",
        "advisor_name": appt.advisor_name or "Selim Karahan",
        "appointment_type": appt.appointment_type,
        "purpose": "",
        "start_time": start_utc.isoformat(),
        "end_time": end_utc.isoformat(),
        "status": appt.status,
        "meeting_notes": "",
        "rating_dismissed": False,
        "rating_submitted": False,
        "cancelled_by": "",
        "cancel_reason": "",
        "cancelled_at": None,
        "can_cancel": False,
        "hours_until_start": 0,
        "created_at": "",
    }


@router.get("/calendar")
def get_calendar_overview(
    agency_id: int = Query(default=1),
    customer_id: int | None = Query(default=None),
    advisor_name: str | None = Query(default=None),
    start_date: str | None = Query(default=None),
    end_date: str | None = Query(default=None),
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> dict:
    """Seçilen emlak işletmesinin/danışmanın randevularını ve manuel kapalı saatlerini getirir."""
    _expire_stale_pending_appointments(db)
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
        parsed_start = _parse_iso_date(start_date, "start_date")
        range_start = datetime.combine(
            parsed_start, time.min, tzinfo=ISTANBUL_TZ
        ).astimezone(timezone.utc)
    if end_date:
        parsed_end = _parse_iso_date(end_date, "end_date")
        range_end = datetime.combine(
            parsed_end, time.max, tzinfo=ISTANBUL_TZ
        ).astimezone(timezone.utc)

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
        s_utc = _ensure_utc(start_dt)
        e_utc = _ensure_utc(end_dt)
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

    pending_count = sum(
        1 for a in filtered_appointments if a.status == "ONAY_BEKLIYOR"
    )
    active_count = sum(1 for a in filtered_appointments if a.status == "AKTIF")
    completed_count = sum(
        1 for a in filtered_appointments if a.status == "TAMAMLANDI"
    )
    cancelled_count = sum(
        1 for a in filtered_appointments if a.status == "IPTAL_EDILDI"
    )
    dropped_count = sum(1 for a in filtered_appointments if a.status == "DUSTU")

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
            else _serialize_public_slot_appointment(appt)
            for appt in filtered_appointments
        ],
        "blocked_slots": [
            serialize_blocked_slot(slot, include_reason=is_owning_agent)
            for slot in filtered_slots
        ],
        "counts": {
            "total_appointments": len(filtered_appointments),
            "pending_appointments": pending_count,
            "active_appointments": active_count,
            "completed_appointments": completed_count,
            "cancelled_appointments": cancelled_count,
            "dropped_appointments": dropped_count,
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


@router.get("/blocked-slots")
def list_blocked_slots(
    agency_id: int | None = Query(default=None),
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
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


@router.post("/blocked-slots", status_code=status.HTTP_201_CREATED)
def create_blocked_slot(
    payload: BlockedSlotCreateRequest,
    current_user: User = Depends(require_agent),
    db: Session = Depends(get_db),
) -> dict:
    """
    Belirtilen saat aralığını manuel kapatır.
    BR-06: Seçilen aralıkta AKTIF randevu varsa kapatma işlemini engeller.
    """
    assert_agency_access(current_user, payload.agency_id)
    agency = db.get(Agency, payload.agency_id)
    if agency is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Emlak işletmesi bulunamadı.",
        )

    req_start = _ensure_utc(payload.start_time)
    req_end = _ensure_utc(payload.end_time)

    if req_end <= req_start:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "message": "Bitiş saati başlangıç saatinden sonra olmalıdır.",
                "field_errors": {
                    "end_time": "Bitiş saati başlangıç saatinden sonra olmalıdır."
                },
            },
        )

    cleaned_advisor = (
        (payload.advisor_name or "").strip()
        or (agency.authorized_person or "").strip()
        or (current_user.full_name or "").strip()
    )
    # BR-06: Aktif randevu çakışma kontrolü (danışman bazlı + timezone güvenli)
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
        existing_start = _ensure_utc(existing.start_time)
        existing_end = _ensure_utc(existing.end_time)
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
            start_str = existing_start.astimezone(display_tz).strftime(
                "%d.%m.%Y %H:%M"
            )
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

    # Mevcut manuel kapatma çakışma kontrolü (danışman bazlı)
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
        slot_start = _ensure_utc(slot.start_time)
        slot_end = _ensure_utc(slot.end_time)
        if slot_start < req_end and slot_end > req_start:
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
    dropped_pending = 0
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

        # Tekrarlanan günlerde çakışan aktif randevu veya mevcut kapalı slot varsa atla (ilk gün zaten yukarıda doğrulandı)
        if idx > 0:
            has_appt_conflict = any(
                _ensure_utc(a.start_time) < cur_end and _ensure_utc(a.end_time) > cur_start
                for a in active_appointments
            )
            has_slot_conflict = any(
                _ensure_utc(s.start_time) < cur_end and _ensure_utc(s.end_time) > cur_start
                for s in existing_slots
            )
            if has_appt_conflict or has_slot_conflict:
                continue

        # UC-5.2 (2a): Kapatılan saatte onay bekleyen talepler otomatik düşer
        for pend in pending_appts:
            if (
                pend.status == "ONAY_BEKLIYOR"
                and _ensure_utc(pend.start_time) < cur_end
                and _ensure_utc(pend.end_time) > cur_start
            ):
                pend.status = "DUSTU"
                dropped_pending += 1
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
        _send_appointment_emails(
            db,
            pend,
            "DROPPED",
            "Seçilen saat dilimi emlak ofisi tarafından manuel kapatıldığı için bekleyen talebiniz düştü.",
        )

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


@router.delete("/blocked-slots/{slot_id}")
def delete_blocked_slot(
    slot_id: int,
    current_user: User = Depends(require_agent),
    db: Session = Depends(get_db),
) -> dict:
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


@router.post("", status_code=status.HTTP_201_CREATED)
def create_appointment(
    payload: AppointmentCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """
    Müşteri randevu talebi (ONAY_BEKLIYOR — BR-5.4..5.6) veya emlakçı manuel randevusu (AKTIF — FR-5.11).
    NFR-5.1: Aynı saat diliminde eşzamanlı çakışmayı önlemek için PostgreSQL advisory lock kullanır.
    """
    is_agent_manual = current_user.role == "AGENT"
    if is_agent_manual:
        assert_agency_access(current_user, payload.agency_id)
    elif payload.user_id and int(payload.user_id) != int(current_user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Başka bir kullanıcı adına randevu oluşturamazsınız.",
        )

    db.execute(
        text("SELECT pg_advisory_xact_lock(:lock_key)"),
        {"lock_key": 500000 + int(payload.agency_id)},
    )
    _expire_stale_pending_appointments(db, commit=False)

    agency = db.get(Agency, payload.agency_id)
    if agency is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Emlak ofisi bulunamadı.",
        )

    prop_obj: Property | None = None
    if payload.property_id:
        prop_obj = db.get(Property, payload.property_id)
        if prop_obj is None or prop_obj.status != "AKTIF":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Yalnızca aktif durumdaki ilanlar için randevu oluşturulabilir.",
            )

    req_start = _ensure_utc(payload.start_time)
    req_end = _ensure_utc(payload.end_time)
    now_utc = datetime.now(timezone.utc)
    if req_end <= req_start:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Bitiş saati başlangıç saatinden sonra olmalıdır.",
        )
    if req_start <= now_utc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Geçmiş tarih veya saat için randevu oluşturulamaz.",
        )

    if (
        not is_agent_manual
        and agency.break_start_hour is not None
        and agency.break_end_hour is not None
    ):
        req_start_hour = req_start.astimezone(ISTANBUL_TZ).hour
        if agency.break_start_hour <= req_start_hour < agency.break_end_hour:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Seçilen saat dilimi ofis mola / öğle arası saatleri içerisindedir. Lütfen farklı bir saat seçiniz.",
            )

    cleaned_advisor = (payload.advisor_name or "").strip() or (
        agency.authorized_person if agency else "Selim Karahan"
    )

    # Çakışma kontrolü (Danışman bazlı aktif randevular ve kapalı saatler)
    active_appointments = list(
        db.scalars(
            select(Appointment).where(
                Appointment.agency_id == payload.agency_id,
                Appointment.status == "AKTIF",
                Appointment.advisor_name == cleaned_advisor,
            )
        ).all()
    )
    for existing in active_appointments:
        if _ensure_utc(existing.start_time) < req_end and _ensure_utc(existing.end_time) > req_start:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Seçilen saat diliminde danışmanın başka bir onaylı randevusu bulunmaktadır. Lütfen farklı bir saat seçiniz.",
            )

    existing_slots = list(
        db.scalars(
            select(BlockedSlot).where(
                BlockedSlot.agency_id == payload.agency_id,
                BlockedSlot.advisor_name == cleaned_advisor,
            )
        ).all()
    )
    for slot in existing_slots:
        if _ensure_utc(slot.start_time) < req_end and _ensure_utc(slot.end_time) > req_start:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Seçilen saat dilimi emlak ofisi tarafından kapatılmıştır. Lütfen farklı bir saat seçiniz.",
            )

    customer_id: int | None = None
    linked_user: User | None = None
    customer_display_name = (payload.customer_name or "").strip()

    if is_agent_manual and payload.customer_id:
        existing_crm = db.get(Customer, payload.customer_id)
        if existing_crm is None or (
            existing_crm.agency_id is not None
            and existing_crm.agency_id != payload.agency_id
        ):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Seçilen CRM müşterisi ofisinizde bulunamadı.",
            )
        customer_id = existing_crm.id
        customer_display_name = (
            f"{existing_crm.first_name} {existing_crm.last_name}".strip()
        )
    elif is_agent_manual:
        tc_ok, cleaned_tc, tc_err = validate_tc_identity_no(payload.tc_identity_no or "")
        if not tc_ok:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"{tc_err}",
            )

        tc_match = db.scalar(
            select(Customer)
            .where(
                Customer.agency_id == payload.agency_id,
                Customer.tc_identity_no == cleaned_tc,
            )
            .order_by(Customer.id.asc())
        )
        if tc_match is not None:
            customer_id = tc_match.id
            if payload.customer_phone and payload.customer_phone.strip():
                tc_match.mobile_phone = payload.customer_phone.strip()
            tc_match.is_tc_verified = True
        else:
            parts = customer_display_name.split()
            first_name = parts[0] if parts else "Müşteri"
            last_name = " ".join(parts[1:]) if len(parts) > 1 else "Kaydı"
            new_cust = Customer(
                agency_id=payload.agency_id,
                first_name=first_name,
                last_name=last_name,
                mobile_phone=(payload.customer_phone or "").strip(),
                tc_identity_no=cleaned_tc,
                is_tc_verified=True,
                customer_type="ALICI",
                source="MANUEL_RANDEVU",
                notes="Danışman manuel randevu oluştururken kaydedildi.",
            )
            db.add(new_cust)
            db.flush()
            customer_id = new_cust.id
    else:
        tc_ok, cleaned_tc, tc_err = validate_tc_identity_no(payload.tc_identity_no or "")
        if not tc_ok:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"{tc_err}",
            )

        linked_user = current_user
        if linked_user.customer_id:
            existing_cust = db.get(Customer, linked_user.customer_id)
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
            first_name = parts[0] if parts else "Müşteri"
            last_name = " ".join(parts[1:]) if len(parts) > 1 else "Kaydı"
            new_cust = Customer(
                agency_id=payload.agency_id,
                first_name=first_name,
                last_name=last_name,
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
            linked_user.customer_id = customer_id

    # BR-5.6: Müşterinin aynı emlak ofisinde aynı anda en fazla 3 bekleyen talebi olabilir
    if not is_agent_manual:
        pending_for_customer = list(
            db.scalars(
                select(Appointment).where(
                    Appointment.agency_id == payload.agency_id,
                    Appointment.customer_id == customer_id,
                    Appointment.status == "ONAY_BEKLIYOR",
                )
            ).all()
        )
        if len(pending_for_customer) >= 3:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    "Aynı emlak ofisinde aynı anda en fazla 3 adet onay bekleyen "
                    "randevu talebiniz olabilir. Mevcut taleplerinizin sonuçlanmasını bekleyin."
                ),
            )

    initial_status = "AKTIF" if is_agent_manual else "ONAY_BEKLIYOR"

    appt = Appointment(
        agency_id=payload.agency_id,
        property_id=payload.property_id,
        customer_id=customer_id,
        advisor_name=cleaned_advisor,
        appointment_type=payload.appointment_type or "FIZIKI",
        purpose=payload.purpose or "ILAN_GOSTERIMI",
        start_time=req_start,
        end_time=req_end,
        status=initial_status,
        meeting_notes="",
    )
    db.add(appt)
    db.flush()

    prop_obj = db.get(Property, payload.property_id) if payload.property_id else None
    thread = ChatThread(
        agency_id=payload.agency_id,
        customer_id=customer_id,
        property_id=payload.property_id,
        appointment_id=appt.id,
        advisor_name=cleaned_advisor,
        thread_type="APPOINTMENT",
        subject=(
            prop_obj.title
            if prop_obj
            else f"{agency.name} — Gösterim Randevusu"
        ),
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
            thread_id=thread.id,
            sender_role="AGENT",
            sender_name=cleaned_advisor,
            content=welcome_text,
        )
    )

    # BR-5.7: Müşterinin isteğe bağlı talep notunu iç meeting_notes yerine ChatMessage olarak kaydet (maks 250 karakter)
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
                sender_name=(
                    cleaned_advisor
                    if is_agent_manual
                    else (customer_display_name or "Müşteri")
                ),
                content=f"Randevu Notu: {raw_customer_note}",
            )
        )

    db.commit()
    db.refresh(appt)
    _send_appointment_emails(
        db, appt, "APPROVED" if is_agent_manual else "REQUESTED"
    )

    return {
        "message": (
            "Manuel randevu oluşturuldu ve takvime işlendi."
            if is_agent_manual
            else "Randevu talebiniz 'Onay Bekliyor' durumunda emlak ofisine iletildi."
        ),
        "appointment": serialize_appointment(
            appt, db, include_meeting_notes=is_agent_manual
        ),
        "thread_id": thread.id,
    }


@router.post("/{appointment_id}/approve")
def approve_appointment(
    appointment_id: int,
    current_user: User = Depends(require_agent),
    db: Session = Depends(get_db),
) -> dict:
    """
    FR-5.5 / BR-5.5 / UC-5.2 / NFR-5.1:
    Emlakçı 'Onay Bekliyor' durumundaki talebi onaylar (Reddetme yoktur).
    Aynı saat dilimine gelen diğer bekleyen talepler otomatik 'DUSTU' olur.
    """
    appt = db.get(Appointment, appointment_id)
    if appt is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Onaylanacak randevu talebi bulunamadı.",
        )
    assert_agency_access(current_user, appt.agency_id)

    db.execute(
        text("SELECT pg_advisory_xact_lock(:lock_key)"),
        {"lock_key": 500000 + int(appt.agency_id)},
    )
    _expire_stale_pending_appointments(db, commit=False)
    db.refresh(appt)

    if appt.status != "ONAY_BEKLIYOR":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Bu randevu şu an '{appt.status}' durumunda olduğu için onaylanamaz.",
        )

    req_start = _ensure_utc(appt.start_time)
    req_end = _ensure_utc(appt.end_time)

    # Çakışan aktif randevu kontrolü
    active_conflicts = list(
        db.scalars(
            select(Appointment).where(
                Appointment.agency_id == appt.agency_id,
                Appointment.advisor_name == appt.advisor_name,
                Appointment.status == "AKTIF",
                Appointment.id != appt.id,
            )
        ).all()
    )
    for other in active_conflicts:
        if _ensure_utc(other.start_time) < req_end and _ensure_utc(other.end_time) > req_start:
            appt.status = "DUSTU"
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Bu saat diliminde başka bir randevu zaten onaylanmış. Bu talep otomatik düşürüldü.",
            )

    appt.status = "AKTIF"

    # BR-5.5: Aynı saat dilimine gelen diğer bekleyen talepleri otomatik DUSTU yap
    other_pending = list(
        db.scalars(
            select(Appointment).where(
                Appointment.agency_id == appt.agency_id,
                Appointment.advisor_name == appt.advisor_name,
                Appointment.status == "ONAY_BEKLIYOR",
                Appointment.id != appt.id,
            )
        ).all()
    )
    dropped_others = 0
    for other in other_pending:
        if _ensure_utc(other.start_time) < req_end and _ensure_utc(other.end_time) > req_start:
            other.status = "DUSTU"
            dropped_others += 1

    db.commit()
    db.refresh(appt)
    _send_appointment_emails(db, appt, "APPROVED")
    for other in other_pending:
        if other.status == "DUSTU":
            _send_appointment_emails(
                db, other, "DROPPED", "Aynı saat dilimine başka bir randevu onaylandı."
            )
    suffix = (
        f" Aynı saatteki {dropped_others} diğer bekleyen talep otomatik düşürüldü."
        if dropped_others > 0
        else ""
    )
    return {
        "message": f"Randevu talebi onaylandı ve takvime işlendi.{suffix}",
        "appointment": serialize_appointment(appt, db, include_meeting_notes=True),
        "dropped_competing_count": dropped_others,
    }


@router.post("/{appointment_id}/cancel")
def cancel_appointment(
    appointment_id: int,
    payload: AppointmentCancelRequest | None = Body(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Randevuyu iptal eder (Randevuya 6 saatten az kaldıysa iptal engellenir)."""
    appt = db.get(Appointment, appointment_id)
    if appt is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Randevu kaydı bulunamadı.",
        )

    is_owner_customer = bool(
        appt.customer_id is not None
        and current_user.customer_id is not None
        and int(current_user.customer_id) == int(appt.customer_id)
    )
    is_owner_agent = (
        current_user.role == "AGENT"
        and int(current_user.agency_id or 0) == int(appt.agency_id)
    )
    if not (is_owner_customer or is_owner_agent):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Yalnızca kendi randevunuzu iptal edebilirsiniz.",
        )

    if appt.status in {"TAMAMLANDI", "IPTAL_EDILDI", "DUSTU"}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Bu randevu '{appt.status}' durumunda olduğu için iptal edilemez.",
        )
    if is_owner_agent and appt.status == "ONAY_BEKLIYOR":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Onay bekleyen randevu talepleri emlakçı tarafından reddedilemez veya iptal edilemez.",
        )

    start_utc = _ensure_utc(appt.start_time)
    now_utc = datetime.now(timezone.utc)
    hours_until = (start_utc - now_utc).total_seconds() / 3600.0
    if hours_until < 6.0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Randevu saatine 6 saatten az kaldığı için online iptal yapılamaz. Lütfen emlak ofisi ile iletişime geçiniz.",
        )

    appt.status = "IPTAL_EDILDI"
    appt.cancelled_by = "AGENT" if is_owner_agent else "CUSTOMER"
    appt.cancel_reason = (payload.reason or "").strip() if payload and payload.reason else ""
    appt.cancel_ack_dismissed = True if is_owner_agent else False
    appt.cancelled_at = now_utc
    db.commit()
    db.refresh(appt)
    _send_appointment_emails(db, appt, "CANCELLED", appt.cancel_reason or "")
    return {
        "message": "Randevunuz iptal edildi ve danışman bilgilendirildi.",
        "appointment": serialize_appointment(
            appt, db, include_meeting_notes=is_owner_agent
        ),
    }


@router.get("/cancelled-pending")
def get_pending_cancellation_notice(
    agency_id: int = Query(...),
    current_user: User = Depends(require_agent),
    db: Session = Depends(get_db),
) -> dict:
    """Müşteri tarafından iptal edilmiş ve danışman tarafından henüz onaylanmamış ilk randevuyu döner."""
    assert_agency_access(current_user, agency_id)
    appt = db.scalar(
        select(Appointment)
        .where(
            Appointment.agency_id == agency_id,
            Appointment.status == "IPTAL_EDILDI",
            Appointment.cancelled_by == "CUSTOMER",
            Appointment.cancel_ack_dismissed.is_(False),
        )
        .order_by(Appointment.cancelled_at.desc(), Appointment.id.desc())
        .limit(1)
    )
    if appt is None:
        return {"pending": None}
    return {"pending": serialize_appointment(appt, db)}


@router.post("/{appointment_id}/dismiss-cancel-notice")
def dismiss_cancellation_notice(
    appointment_id: int,
    current_user: User = Depends(require_agent),
    db: Session = Depends(get_db),
) -> dict:
    appt = db.get(Appointment, appointment_id)
    if appt is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Randevu kaydı bulunamadı.",
        )
    assert_agency_access(current_user, appt.agency_id)
    appt.cancel_ack_dismissed = True
    db.commit()
    return {"message": "İptal bildirimi kapatıldı."}


@router.get("/property-access")
def check_property_chat_access(
    property_id: int = Query(...),
    customer_id: int = Query(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Müşterinin ilgili ilana randevu veya satış başvurusu üzerinden sohbet yetkisi olup olmadığını döner."""
    if current_user.role == "CUSTOMER" and int(current_user.customer_id or 0) != int(customer_id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Başka bir müşterinin erişim bilgisini sorgulayamazsınız.",
        )
    prop = db.get(Property, property_id)
    is_owner = prop is not None and prop.owner_customer_id == customer_id
    appt = db.scalar(
        select(Appointment)
        .where(
            Appointment.customer_id == customer_id,
            Appointment.property_id == property_id,
            Appointment.status.in_(["AKTIF", "TAMAMLANDI"]),
        )
        .limit(1)
    )
    return {"has_access": bool(is_owner or appt is not None)}


@router.patch("/{appointment_id}")
def update_appointment_details(
    appointment_id: int,
    payload: AppointmentUpdateRequest,
    current_user: User = Depends(require_agent),
    db: Session = Depends(get_db),
) -> dict:
    """Takvim içinden randevu durumunu ve geçmiş randevu görüşme notunu günceller."""
    appt = db.get(Appointment, appointment_id)
    if appt is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Randevu kaydı bulunamadı.",
        )
    assert_agency_access(current_user, appt.agency_id)

    now_utc = datetime.now(timezone.utc)
    start_utc = _ensure_utc(appt.start_time)
    end_utc = _ensure_utc(appt.end_time)
    became_cancelled = False
    became_approved = False
    dropped_other_pending: list[Appointment] = []

    if payload.status and payload.status != appt.status:
        if appt.status in {"TAMAMLANDI", "IPTAL_EDILDI", "DUSTU"}:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Sonuçlanmış ('{appt.status}') durumdaki randevu '{payload.status}' durumuna geçirilemez.",
            )

        if payload.status not in {"AKTIF", "TAMAMLANDI", "IPTAL_EDILDI"}:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Geçersiz randevu durum geçişi: {payload.status}",
            )

        if payload.status == "AKTIF" and appt.status != "AKTIF":
            if appt.status == "ONAY_BEKLIYOR":
                db.execute(
                    text("SELECT pg_advisory_xact_lock(:lock_key)"),
                    {"lock_key": 500000 + int(appt.agency_id)},
                )
                _expire_stale_pending_appointments(db, commit=False)
                db.refresh(appt)
                if appt.status != "ONAY_BEKLIYOR":
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"Bu randevu şu an '{appt.status}' durumunda olduğu için onaylanamaz.",
                    )

            active_conflicts = list(
                db.scalars(
                    select(Appointment).where(
                        Appointment.agency_id == appt.agency_id,
                        Appointment.advisor_name == appt.advisor_name,
                        Appointment.status == "AKTIF",
                        Appointment.id != appt.id,
                    )
                ).all()
            )
            for other in active_conflicts:
                if (
                    _ensure_utc(other.start_time) < end_utc
                    and _ensure_utc(other.end_time) > start_utc
                ):
                    raise HTTPException(
                        status_code=status.HTTP_409_CONFLICT,
                        detail="Bu saat diliminde danışmanın başka bir aktif randevusu bulunmaktadır.",
                    )
            slot_conflicts = list(
                db.scalars(
                    select(BlockedSlot).where(
                        BlockedSlot.agency_id == appt.agency_id,
                        BlockedSlot.advisor_name == appt.advisor_name,
                    )
                ).all()
            )
            for slot in slot_conflicts:
                if (
                    _ensure_utc(slot.start_time) < end_utc
                    and _ensure_utc(slot.end_time) > start_utc
                ):
                    raise HTTPException(
                        status_code=status.HTTP_409_CONFLICT,
                        detail="Bu saat dilimi danışman için manuel olarak kapatılmıştır.",
                    )

            if appt.status == "ONAY_BEKLIYOR":
                other_pending = list(
                    db.scalars(
                        select(Appointment).where(
                            Appointment.agency_id == appt.agency_id,
                            Appointment.advisor_name == appt.advisor_name,
                            Appointment.status == "ONAY_BEKLIYOR",
                            Appointment.id != appt.id,
                        )
                    ).all()
                )
                for other in other_pending:
                    if (
                        _ensure_utc(other.start_time) < end_utc
                        and _ensure_utc(other.end_time) > start_utc
                    ):
                        other.status = "DUSTU"
                        dropped_other_pending.append(other)
                became_approved = True

        if payload.status == "IPTAL_EDILDI" and appt.status == "ONAY_BEKLIYOR":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Onay bekleyen randevu talepleri reddedilemez veya iptal edilemez.",
            )
        if payload.status == "IPTAL_EDILDI" and appt.status == "AKTIF":
            hours_until = (start_utc - now_utc).total_seconds() / 3600.0
            if hours_until < 6.0:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Randevuya 6 saatten az kaldığı için iptal edilemez.",
                )
            became_cancelled = True
        appt.status = payload.status
        if payload.status == "IPTAL_EDILDI":
            appt.cancelled_by = "AGENT"
            appt.cancel_ack_dismissed = True
            appt.cancelled_at = now_utc

    if payload.meeting_notes is not None:
        cleaned_notes = payload.meeting_notes.strip()
        if len(cleaned_notes) > 1000:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Görüşme notu en fazla 1000 karakter olabilir.",
            )
        if cleaned_notes and start_utc > now_utc and appt.status != "TAMAMLANDI":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Görüşme notu yalnızca tarihi geçmiş veya tamamlanmış randevulara eklenebilir.",
            )
        appt.meeting_notes = cleaned_notes

    db.commit()
    db.refresh(appt)
    if became_approved:
        _send_appointment_emails(db, appt, "APPROVED")
        for other in dropped_other_pending:
            _send_appointment_emails(
                db, other, "DROPPED", "Aynı saat dilimine başka bir randevu onaylandı."
            )
    if became_cancelled:
        _send_appointment_emails(db, appt, "CANCELLED")
    return {
        "message": "Randevu bilgileri güncellendi.",
        "appointment": serialize_appointment(appt, db, include_meeting_notes=True),
    }



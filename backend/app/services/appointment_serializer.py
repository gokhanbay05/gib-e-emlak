from datetime import date, datetime, timedelta, timezone
try:
    from zoneinfo import ZoneInfo

    ISTANBUL_TZ = ZoneInfo("Europe/Istanbul")
except Exception:
    ISTANBUL_TZ = timezone(timedelta(hours=3))
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models import Agency, Appointment, BlockedSlot, Customer, Property

WORKING_START_HOUR = 9
WORKING_END_HOUR = 21


def ensure_utc(dt: datetime) -> datetime:
    """Naive veya farklı zaman dilimindeki datetime nesnesini UTC'ye normalize eder."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def parse_iso_date(value: str, param_name: str) -> date:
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

    start_utc = ensure_utc(appt.start_time)
    end_utc = ensure_utc(appt.end_time)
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
            ensure_utc(appt.cancelled_at).isoformat() if appt.cancelled_at else None
        ),
        "can_cancel": can_cancel,
        "hours_until_start": hours_until_start,
        "created_at": (
            ensure_utc(appt.created_at).isoformat() if appt.created_at else ""
        ),
    }


def serialize_blocked_slot(slot: BlockedSlot, include_reason: bool = True) -> dict:
    """Manuel kapatılmış saat dilimi kaydını JSON sözlüğüne dönüştürür."""
    return {
        "id": slot.id,
        "agency_id": slot.agency_id,
        "advisor_name": slot.advisor_name or "Selim Karahan",
        "start_time": ensure_utc(slot.start_time).isoformat(),
        "end_time": ensure_utc(slot.end_time).isoformat(),
        "reason": slot.reason if include_reason else "",
        "created_at": (
            ensure_utc(slot.created_at).isoformat() if slot.created_at else ""
        ),
    }


def serialize_public_slot_appointment(appt: Appointment) -> dict:
    """Ziyaretçi/diğer müşteriler için PII içermeyen yalnızca dolu saat dilimi döner."""
    start_utc = ensure_utc(appt.start_time)
    end_utc = ensure_utc(appt.end_time)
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

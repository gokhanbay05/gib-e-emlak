from datetime import datetime
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.models import Appointment, BlockedSlot
from app.services.appointment_mailer import expire_stale_pending_appointments
from app.services.appointment_serializer import ensure_utc


def acquire_agency_lock_and_expire(db: Session, agency_id: int) -> None:
    """Acquires per-agency advisory transaction lock and expires stale pending requests."""
    db.execute(text("SELECT pg_advisory_xact_lock(:lock_key)"), {"lock_key": 500000 + int(agency_id)})
    expire_stale_pending_appointments(db, commit=False)


def has_active_appointment_conflict(
    db: Session,
    agency_id: int,
    advisor_name: str,
    req_start: datetime,
    req_end: datetime,
    exclude_id: int | None = None,
) -> bool:
    """Checks whether an advisor already has an overlapping active appointment."""
    stmt = select(Appointment).where(
        Appointment.agency_id == agency_id,
        Appointment.advisor_name == advisor_name,
        Appointment.status == "AKTIF",
    )
    if exclude_id is not None:
        stmt = stmt.where(Appointment.id != exclude_id)
    return any(
        ensure_utc(e.start_time) < req_end and ensure_utc(e.end_time) > req_start
        for e in db.scalars(stmt).all()
    )


def has_blocked_slot_conflict(
    db: Session, agency_id: int, advisor_name: str, req_start: datetime, req_end: datetime
) -> bool:
    """Checks whether the requested time overlaps a manually blocked slot for the advisor."""
    slots = db.scalars(
        select(BlockedSlot).where(
            BlockedSlot.agency_id == agency_id, BlockedSlot.advisor_name == advisor_name
        )
    ).all()
    return any(
        ensure_utc(s.start_time) < req_end and ensure_utc(s.end_time) > req_start for s in slots
    )


def drop_competing_pending(
    db: Session, appt: Appointment, req_start: datetime, req_end: datetime
) -> list[Appointment]:
    """Marks competing pending appointment requests in the same slot as DUSTU."""
    other_pending = db.scalars(
        select(Appointment).where(
            Appointment.agency_id == appt.agency_id,
            Appointment.advisor_name == appt.advisor_name,
            Appointment.status == "ONAY_BEKLIYOR",
            Appointment.id != appt.id,
        )
    ).all()
    dropped: list[Appointment] = []
    for other in other_pending:
        if ensure_utc(other.start_time) < req_end and ensure_utc(other.end_time) > req_start:
            other.status = "DUSTU"
            dropped.append(other)
    return dropped

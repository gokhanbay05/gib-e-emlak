from fastapi import APIRouter, Body, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import (
    assert_agency_access,
    get_current_user,
    get_optional_user,
    require_agent,
)
from app.models import Appointment, Property, User
from app.schemas.appointment import (
    AppointmentCancelRequest,
    AppointmentCreateRequest,
    AppointmentUpdateRequest,
    BlockedSlotCreateRequest,
)
from app.services.appointment_serializer import (
    serialize_appointment,
    serialize_blocked_slot,
)
from app.services.appointment_mutations import (
    approve_appointment_service,
    cancel_appointment_service,
    update_appointment_details_service,
)
from app.services.appointment_service import create_appointment_service
from app.services.blocked_slot_service import (
    create_blocked_slot_service,
    delete_blocked_slot_service,
    get_calendar_overview_service,
    list_blocked_slots_service,
)

router = APIRouter(
    prefix="/api/appointments",
    tags=["Randevu Takvimi & Saat Kapatma"],
)

__all__ = ["router", "serialize_appointment", "serialize_blocked_slot"]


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
    return get_calendar_overview_service(
        agency_id=agency_id,
        customer_id=customer_id,
        advisor_name=advisor_name,
        start_date=start_date,
        end_date=end_date,
        current_user=current_user,
        db=db,
    )


@router.get("/blocked-slots")
def list_blocked_slots(
    agency_id: int | None = Query(default=None),
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> dict:
    """Emlakçının manuel olarak kapattığı saat dilimlerini listeler (FR-5.2 / NFR-5.3)."""
    return list_blocked_slots_service(agency_id, current_user, db)


@router.post("/blocked-slots", status_code=status.HTTP_201_CREATED)
def create_blocked_slot(
    payload: BlockedSlotCreateRequest,
    current_user: User = Depends(require_agent),
    db: Session = Depends(get_db),
) -> dict:
    """Belirtilen saat aralığını manuel kapatır."""
    return create_blocked_slot_service(payload, current_user, db)


@router.delete("/blocked-slots/{slot_id}")
def delete_blocked_slot(
    slot_id: int,
    current_user: User = Depends(require_agent),
    db: Session = Depends(get_db),
) -> dict:
    """Manuel olarak kapatılmış bir saat diliminin kilidini açar."""
    return delete_blocked_slot_service(slot_id, current_user, db)


@router.post("", status_code=status.HTTP_201_CREATED)
def create_appointment(
    payload: AppointmentCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Müşteri randevu talebi (ONAY_BEKLIYOR) veya emlakçı manuel randevusu (AKTIF)."""
    return create_appointment_service(payload, current_user, db)


@router.post("/{appointment_id}/approve")
def approve_appointment(
    appointment_id: int,
    current_user: User = Depends(require_agent),
    db: Session = Depends(get_db),
) -> dict:
    """Emlakçı 'Onay Bekliyor' durumundaki talebi onaylar; çakışan talepler otomatik 'DUSTU' olur."""
    return approve_appointment_service(appointment_id, current_user, db)


@router.post("/{appointment_id}/cancel")
def cancel_appointment(
    appointment_id: int,
    payload: AppointmentCancelRequest | None = Body(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Randevuyu iptal eder (Randevuya 6 saatten az kaldıysa iptal engellenir)."""
    return cancel_appointment_service(appointment_id, payload, current_user, db)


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
    return update_appointment_details_service(appointment_id, payload, current_user, db)

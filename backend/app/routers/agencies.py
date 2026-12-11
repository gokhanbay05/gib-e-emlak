from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, require_agent
from app.models import Agency, User
from app.schemas.agency import AgencySellRequestCreate, AgencyUpdateRequest
from app.services.advisor_service import (
    create_agency_advisor_service,
    delete_agency_advisor_service,
    update_agency_profile_service,
    update_agency_working_hours_service,
)
from app.services.agency_serializer import (
    serialize_agency,
    serialize_agency_advisors,
)
from app.services.sell_request_service import (
    approve_sell_request_service,
    create_agency_sell_request_service,
    list_agency_sell_requests_service,
    reject_sell_request_service,
)

router = APIRouter(prefix="/api/agencies", tags=["İşyeri (Emlak Ofisi) Tanımı"])

__all__ = ["router", "serialize_agency"]


@router.get("")
def list_agencies(db: Session = Depends(get_db)) -> dict:
    agencies = db.scalars(select(Agency).order_by(Agency.id)).all()
    return {"agencies": [serialize_agency(a, db) for a in agencies]}


@router.get("/{agency_id}")
def get_agency_detail(agency_id: int, db: Session = Depends(get_db)) -> dict:
    agency = db.get(Agency, agency_id)
    if agency is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Emlak işletmesi kaydı bulunamadı.",
        )
    return {"agency": serialize_agency(agency, db)}


@router.put("/{agency_id}")
def update_agency_profile(
    agency_id: int,
    payload: AgencyUpdateRequest,
    current_user: User = Depends(require_agent),
    db: Session = Depends(get_db),
) -> dict:
    return update_agency_profile_service(agency_id, payload, current_user, db)


@router.get("/{agency_id}/sell-requests")
def list_agency_sell_requests(
    agency_id: int,
    customer_id: int | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    return list_agency_sell_requests_service(agency_id, customer_id, current_user, db)


@router.post("/{agency_id}/sell-requests", status_code=status.HTTP_201_CREATED)
def create_agency_sell_request(
    agency_id: int,
    payload: AgencySellRequestCreate,
    db: Session = Depends(get_db),
) -> dict:
    return create_agency_sell_request_service(agency_id, payload, db)


@router.post("/{agency_id}/sell-requests/{customer_id}/approve")
def approve_sell_request(
    agency_id: int,
    customer_id: int,
    current_user: User = Depends(require_agent),
    db: Session = Depends(get_db),
) -> dict:
    """Emlakçı müşterinin satış/kiralama başvurusunu kabul eder ve sohbet odasını açar."""
    return approve_sell_request_service(agency_id, customer_id, current_user, db)


@router.post("/{agency_id}/sell-requests/{customer_id}/reject")
def reject_sell_request(
    agency_id: int,
    customer_id: int,
    payload: dict | None = None,
    current_user: User = Depends(require_agent),
    db: Session = Depends(get_db),
) -> dict:
    """Emlakçı müşterinin satış/kiralama başvurusunu reddeder."""
    return reject_sell_request_service(agency_id, customer_id, payload, current_user, db)


@router.post("/{agency_id}/advisors", status_code=status.HTTP_201_CREATED)
def create_agency_advisor_account(
    agency_id: int,
    payload: dict,
    current_user: User = Depends(require_agent),
    db: Session = Depends(get_db),
) -> dict:
    return create_agency_advisor_service(agency_id, payload, current_user, db)


@router.get("/{agency_id}/advisors")
def list_agency_advisors(
    agency_id: int,
    db: Session = Depends(get_db),
) -> dict:
    agency = db.get(Agency, agency_id)
    if agency is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Emlak işletmesi bulunamadı.",
        )
    return {"advisors": serialize_agency_advisors(agency, db)}


@router.delete("/{agency_id}/advisors/{advisor_user_id}")
def delete_agency_advisor(
    agency_id: int,
    advisor_user_id: int,
    current_user: User = Depends(require_agent),
    db: Session = Depends(get_db),
) -> dict:
    """Ofis yöneticisi kurucu dışındaki danışman hesabını siler; mevcut ilan/randevuları kurucuya devreder."""
    return delete_agency_advisor_service(agency_id, advisor_user_id, current_user, db)


@router.put("/{agency_id}/working-hours")
def update_agency_working_hours(
    agency_id: int,
    payload: dict,
    current_user: User = Depends(require_agent),
    db: Session = Depends(get_db),
) -> dict:
    """Emlak ofisinin mesai saatlerini ve çalışma günlerini günceller."""
    return update_agency_working_hours_service(agency_id, payload, current_user, db)

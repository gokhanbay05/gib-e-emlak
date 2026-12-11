from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import assert_agency_access, require_agent
from app.models import Appointment, Customer, Property, User
from app.schemas.customer import CustomerCreateRequest, CustomerUpdateRequest
from app.services.customer_matching_service import match_customer_to_properties
from app.services.customer_serializer import (
    build_customer_detail_payload,
    query_and_serialize_customers,
    serialize_customer,
)
from app.services.customer_validator import (
    assert_customer_access,
    validate_customer_fields,
)

router = APIRouter(prefix="/api/customers", tags=["Müşteri Tanımı (GİB Madde 2)"])


@router.get("")
def list_customers(
    agency_id: int | None = None,
    customer_type: str | None = None,
    search: str | None = None,
    sort_by: str = "created_at",
    sort_dir: str = "desc",
    current_user: User = Depends(require_agent),
    db: Session = Depends(get_db),
) -> dict:
    return query_and_serialize_customers(
        agency_id=agency_id,
        customer_type=customer_type,
        search=search,
        sort_by=sort_by,
        sort_dir=sort_dir,
        current_user=current_user,
        db=db,
    )


@router.get("/{customer_id}")
def get_customer_detail(
    customer_id: int,
    current_user: User = Depends(require_agent),
    db: Session = Depends(get_db),
) -> dict:
    customer = db.get(Customer, customer_id)
    if customer is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Müşteri kaydı bulunamadı.",
        )
    assert_customer_access(current_user, customer, db)
    return build_customer_detail_payload(customer, current_user, db)


@router.post("", status_code=status.HTTP_201_CREATED)
def create_customer(
    payload: CustomerCreateRequest,
    current_user: User = Depends(require_agent),
    db: Session = Depends(get_db),
) -> dict:
    assert_agency_access(current_user, payload.agency_id)
    cleaned = validate_customer_fields(
        first_name=payload.first_name,
        last_name=payload.last_name,
        mobile_phone=payload.mobile_phone,
        home_phone=payload.home_phone,
        email=payload.email,
        tc_identity_no=payload.tc_identity_no,
        customer_type=payload.customer_type,
        customer_types=payload.customer_types,
        demand=payload.demand,
        notes=payload.notes,
        agency_id=payload.agency_id,
        check_agency=True,
        db=db,
    )

    customer = Customer(
        agency_id=payload.agency_id,
        first_name=cleaned["first_name"],
        last_name=cleaned["last_name"],
        mobile_phone=cleaned["mobile_phone"],
        home_phone=cleaned["home_phone"],
        email=cleaned["email"],
        tc_identity_no=cleaned["tc_identity_no"],
        is_tc_verified=cleaned["is_tc_verified"],
        customer_type=cleaned["customer_type"],
        customer_types=cleaned["customer_types"],
        demand_json=cleaned["demand_json"],
        source="MANUEL",
        notes=cleaned["notes"],
    )
    db.add(customer)
    db.commit()
    db.refresh(customer)

    return {
        "message": "Müşteri kaydı başarıyla oluşturuldu.",
        "customer": serialize_customer(customer, db),
    }


@router.put("/{customer_id}")
def update_customer(
    customer_id: int,
    payload: CustomerUpdateRequest,
    current_user: User = Depends(require_agent),
    db: Session = Depends(get_db),
) -> dict:
    customer = db.get(Customer, customer_id)
    if customer is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Güncellenecek müşteri kaydı bulunamadı.",
        )
    assert_customer_access(current_user, customer, db, require_owner=True)

    cleaned = validate_customer_fields(
        first_name=payload.first_name,
        last_name=payload.last_name,
        mobile_phone=payload.mobile_phone,
        home_phone=payload.home_phone,
        email=payload.email,
        tc_identity_no=payload.tc_identity_no,
        customer_type=payload.customer_type,
        customer_types=payload.customer_types,
        demand=payload.demand,
        notes=payload.notes,
        agency_id=customer.agency_id or current_user.agency_id,
        exclude_customer_id=customer.id,
        db=db,
    )

    customer.first_name = cleaned["first_name"]
    customer.last_name = cleaned["last_name"]
    customer.mobile_phone = cleaned["mobile_phone"]
    customer.home_phone = cleaned["home_phone"]
    customer.email = cleaned["email"]
    customer.tc_identity_no = cleaned["tc_identity_no"]
    customer.is_tc_verified = cleaned["is_tc_verified"]
    customer.customer_type = cleaned["customer_type"]
    customer.customer_types = cleaned["customer_types"]
    customer.demand_json = cleaned["demand_json"]
    customer.notes = cleaned["notes"]

    db.commit()
    db.refresh(customer)

    return {
        "message": "Müşteri bilgileri başarıyla güncellendi.",
        "customer": serialize_customer(customer, db),
    }


@router.delete("/{customer_id}")
def delete_customer(
    customer_id: int,
    current_user: User = Depends(require_agent),
    db: Session = Depends(get_db),
) -> dict:
    """FR-2.11 / BR-2.4: Bağlı mülkü olmayan müşteri kaydını siler."""
    customer = db.get(Customer, customer_id)
    if customer is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Silinecek müşteri kaydı bulunamadı.",
        )
    assert_customer_access(current_user, customer, db, require_owner=True)

    owned_count = (
        db.scalar(
            select(func.count())
            .select_from(Property)
            .where(Property.owner_customer_id == customer.id)
        )
        or 0
    )
    if owned_count > 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Bu müşteriye bağlı {owned_count} adet mülk kaydı bulunduğu için "
                "silinemez. Önce bağlı mülkleri başka bir müşteriye aktarın veya pasife alın."
            ),
        )

    linked_users = db.scalars(
        select(User).where(User.customer_id == customer.id)
    ).all()
    for u in linked_users:
        u.customer_id = None

    # BR-6.5: Silinen müşterinin geçmiş randevularını anonim olarak koru
    linked_appts = db.scalars(
        select(Appointment).where(Appointment.customer_id == customer.id)
    ).all()
    for appt in linked_appts:
        appt.customer_id = None
    db.flush()

    full_name = f"{customer.first_name} {customer.last_name}".strip()
    db.delete(customer)
    db.commit()
    return {
        "message": f"'{full_name}' müşteri kaydı KVKK kapsamında silindi.",
        "deleted_id": customer_id,
    }


@router.get("/{customer_id}/matches")
def match_customer_properties(
    customer_id: int,
    current_user: User = Depends(require_agent),
    db: Session = Depends(get_db),
) -> dict:
    """FR-2.10 / BR-2.6 / BR-2.7 / UC-2.3: Alıcı/Kiracı müşteri için ofis portföyünden AI eşleştirme."""
    customer = db.get(Customer, customer_id)
    if customer is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Müşteri kaydı bulunamadı.",
        )
    assert_customer_access(current_user, customer, db, require_owner=True)
    return match_customer_to_properties(customer, current_user, db)

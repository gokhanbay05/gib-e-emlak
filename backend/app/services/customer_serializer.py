import json
import re
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.security import assert_agency_access
from app.core.validators import (
    mask_tc_identity,
    normalize_turkish_search,
    turkish_sort_key,
)
from app.models import Appointment, Customer, Property, User

VALID_CUSTOMER_TYPES = ("ALICI", "SATICI", "KIRALAYAN", "KIRACI")


def get_customer_types(customer: Customer) -> list[str]:
    """Müşterinin çoklu veya tekil müşteri tiplerini normalize edilmiş liste olarak döner."""
    if customer.customer_types:
        parsed = [
            t.strip().upper()
            for t in customer.customer_types.split(",")
            if t.strip().upper() in VALID_CUSTOMER_TYPES
        ]
        if parsed:
            return list(dict.fromkeys(parsed))
    if customer.customer_type in VALID_CUSTOMER_TYPES:
        return [customer.customer_type]
    return ["ALICI"]


def parse_demand(customer: Customer) -> dict | None:
    """Müşterinin talep JSON bilgisini sözlük olarak ayrıştırır."""
    if not customer.demand_json:
        return None
    try:
        data = json.loads(customer.demand_json)
        if isinstance(data, dict):
            return data
    except Exception:
        pass
    return None


def serialize_customer(customer: Customer, db: Session) -> dict:
    """Müşteri kaydını mülk ve randevu sayılarıyla birlikte API sözlüğüne dönüştürür."""
    property_count = (
        db.scalar(
            select(func.count())
            .select_from(Property)
            .where(Property.owner_customer_id == customer.id)
        )
        or 0
    )
    appointment_count = (
        db.scalar(
            select(func.count())
            .select_from(Appointment)
            .where(Appointment.customer_id == customer.id)
        )
        or 0
    )
    types_list = get_customer_types(customer)

    return {
        "id": customer.id,
        "agency_id": customer.agency_id,
        "first_name": customer.first_name,
        "last_name": customer.last_name,
        "full_name": f"{customer.first_name} {customer.last_name}".strip(),
        "mobile_phone": customer.mobile_phone,
        "home_phone": customer.home_phone or "",
        "email": customer.email or "",
        "tc_identity_no": customer.tc_identity_no or "",
        "tc_identity_masked": mask_tc_identity(customer.tc_identity_no),
        "is_tc_verified": bool(customer.is_tc_verified),
        "customer_type": types_list[0],
        "customer_types": types_list,
        "demand": parse_demand(customer),
        "source": customer.source,
        "notes": customer.notes or "",
        "property_count": int(property_count),
        "appointment_count": int(appointment_count),
        "created_at": customer.created_at.isoformat() if customer.created_at else "",
    }


def matches_customer_search(item: dict, raw_search: str) -> bool:
    """Türkçe karakter duyarsız metin ve rakam (telefon/TCKN) araması uygular."""
    query_norm = normalize_turkish_search(raw_search.strip())
    if not query_norm:
        return True

    text_fields = (
        item["first_name"],
        item["last_name"],
        item["full_name"],
        item["mobile_phone"],
        item["home_phone"],
        item["email"],
        item["tc_identity_no"],
    )
    for val in text_fields:
        if val and query_norm in normalize_turkish_search(val):
            return True

    query_digits = re.sub(r"\D", "", raw_search)
    if query_digits:
        for phone_or_id in (
            item["mobile_phone"],
            item["home_phone"],
            item["tc_identity_no"],
        ):
            if phone_or_id and query_digits in re.sub(r"\D", "", phone_or_id):
                return True

    return False


def query_and_serialize_customers(
    *,
    agency_id: int | None,
    customer_type: str | None,
    search: str | None,
    sort_by: str,
    sort_dir: str,
    current_user: User,
    db: Session,
) -> dict:
    """Ajans kapsamındaki müşterileri listeler, kategori sayımlarını hesaplar, filtreler ve sıralar."""
    if agency_id is not None:
        assert_agency_access(current_user, agency_id)
    effective_agency_id = current_user.agency_id

    base_stmt = select(Customer)
    if effective_agency_id is not None:
        appt_cust_ids = select(Appointment.customer_id).where(
            Appointment.agency_id == effective_agency_id,
            Appointment.customer_id.is_not(None),
        )
        base_stmt = base_stmt.where(
            or_(
                Customer.agency_id == effective_agency_id,
                Customer.id.in_(appt_cust_ids),
            )
        )

    scoped_customers = db.scalars(base_stmt).all()

    counts: dict[str, int] = {
        "ALL": len(scoped_customers),
        "ALICI": 0,
        "SATICI": 0,
        "KIRALAYAN": 0,
        "KIRACI": 0,
    }
    for cust in scoped_customers:
        for t in get_customer_types(cust):
            if t in counts:
                counts[t] += 1

    normalized_type = (customer_type or "").strip().upper()
    if normalized_type in VALID_CUSTOMER_TYPES:
        filtered_models = [
            c for c in scoped_customers if normalized_type in get_customer_types(c)
        ]
    else:
        filtered_models = list(scoped_customers)

    serialized = [serialize_customer(c, db) for c in filtered_models]

    if search and search.strip():
        serialized = [item for item in serialized if matches_customer_search(item, search)]

    reverse = (sort_dir or "desc").strip().lower() == "desc"
    sort_field = (sort_by or "created_at").strip().lower()

    if sort_field == "name":
        serialized.sort(
            key=lambda item: turkish_sort_key(item["full_name"]),
            reverse=reverse,
        )
    elif sort_field == "property_count":
        serialized.sort(
            key=lambda item: (item["property_count"], item["id"]),
            reverse=reverse,
        )
    elif sort_field in {"customer_type", "type"}:
        serialized.sort(
            key=lambda item: (
                turkish_sort_key(item["customer_type"]),
                turkish_sort_key(item["full_name"]),
            ),
            reverse=reverse,
        )
    else:
        serialized.sort(
            key=lambda item: (item["created_at"], item["id"]),
            reverse=reverse,
        )

    return {"customers": serialized, "counts": counts}


def build_customer_detail_payload(
    customer: Customer, current_user: User, db: Session
) -> dict:
    """Müşteri detayıyla birlikte sahip olduğu mülkler ve randevu geçmişini derler."""
    properties = db.scalars(
        select(Property)
        .where(
            Property.owner_customer_id == customer.id,
            Property.agency_id == current_user.agency_id,
        )
        .order_by(Property.created_at.desc(), Property.id.desc())
    ).all()

    owned_properties = [
        {
            "id": prop.id,
            "title": prop.title,
            "listing_type": prop.listing_type,
            "property_type": prop.property_type,
            "room_count": prop.room_count,
            "gross_sqm": prop.gross_sqm,
            "net_sqm": prop.net_sqm,
            "floor_number": prop.floor_number,
            "building_floors": prop.building_floors,
            "heating_type": prop.heating_type,
            "price": float(prop.price),
            "city": prop.city,
            "district": prop.district,
            "neighborhood": prop.neighborhood,
            "status": prop.status,
            "is_owner_id_verified": bool(prop.is_owner_id_verified),
            "image_url": prop.image_url or "",
            "created_at": prop.created_at.isoformat() if prop.created_at else "",
        }
        for prop in properties
    ]

    appts = db.scalars(
        select(Appointment)
        .where(
            Appointment.customer_id == customer.id,
            Appointment.agency_id == current_user.agency_id,
        )
        .order_by(Appointment.start_time.desc(), Appointment.id.desc())
    ).all()

    appointments = [
        {
            "id": appt.id,
            "appointment_type": appt.appointment_type,
            "purpose": appt.purpose,
            "property_id": appt.property_id,
            "property_title": appt.property_item.title if appt.property_item else "",
            "start_time": appt.start_time.isoformat() if appt.start_time else "",
            "end_time": appt.end_time.isoformat() if appt.end_time else "",
            "status": appt.status,
            "meeting_notes": appt.meeting_notes or "",
        }
        for appt in appts
    ]

    return {
        "customer": {
            **serialize_customer(customer, db),
            "owned_properties": owned_properties,
            "appointments": appointments,
        }
    }

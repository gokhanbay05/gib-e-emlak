import re
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import (
    Agency,
    AgencyReview,
    Appointment,
    Customer,
    Property,
    User,
)

_SELL_REQUEST_NOTES_RE = re.compile(
    r"^\[EV SATIŞ/KİRALAMA BAŞVURUSU\]\s+"
    r"(?P<listing_type>[A-Z]+)\s+(?P<property_type>[A-Z]+)\s*\|\s*"
    r"(?P<room_count>[^|]+?)\s*\|\s*"
    r"(?P<gross_sqm>\d+)\s*m²\s*\|\s*"
    r"Beklenen Fiyat:\s*₺(?P<expected_price>[\d,]+)\s*\|\s*"
    r"Konum:\s*(?P<neighborhood>[^,]+),\s*(?P<district>[^/]+)/(?P<city>[^|]+)"
)


def serialize_agency_advisors(agency: Agency, db: Session) -> list[dict]:
    agent_users = list(
        db.scalars(
            select(User)
            .where(User.agency_id == agency.id, User.role == "AGENT")
            .order_by(User.id.asc())
        ).all()
    )
    founder_lower = (agency.authorized_person or "").strip().lower()
    advisors = []
    for u in agent_users:
        is_founder = (u.full_name or "").strip().lower() == founder_lower
        advisors.append(
            {
                "id": u.id,
                "agency_id": agency.id,
                "full_name": u.full_name,
                "email": u.email,
                "title": (
                    "Şirket Yetkilisi & Sorumlu Emlak Danışmanı"
                    if is_founder
                    else "Gayrimenkul Danışmanı"
                ),
                "phone": u.phone or agency.phone,
                "avatar_url": u.avatar_url or "",
                "experience_years": 10 if is_founder else 5,
                "specialty": "Kurumsal Portföy Yönetimi",
                "is_founder": is_founder,
                "can_manage_office": is_founder,
            }
        )
    if not advisors:
        advisors.append(
            {
                "id": agency.id * 1000,
                "agency_id": agency.id,
                "full_name": agency.authorized_person,
                "email": "",
                "title": "Şirket Yetkilisi & Sorumlu Emlak Danışmanı",
                "phone": agency.mobile_phone or agency.phone,
                "avatar_url": agency.logo_url or "",
                "experience_years": 10,
                "specialty": "Kurumsal Portföy Yönetimi",
                "is_founder": True,
                "can_manage_office": True,
            }
        )
    return advisors


def serialize_agency(agency: Agency, db: Session) -> dict:
    property_count = (
        db.scalar(
            select(func.count()).select_from(Property).where(Property.agency_id == agency.id)
        )
        or 0
    )
    active_property_count = (
        db.scalar(
            select(func.count())
            .select_from(Property)
            .where(Property.agency_id == agency.id, Property.status == "AKTIF")
        )
        or 0
    )
    customer_count = (
        db.scalar(
            select(func.count()).select_from(Customer).where(Customer.agency_id == agency.id)
        )
        or 0
    )
    appointment_count = (
        db.scalar(
            select(func.count())
            .select_from(Appointment)
            .where(Appointment.agency_id == agency.id)
        )
        or 0
    )
    review_count = (
        db.scalar(
            select(func.count())
            .select_from(AgencyReview)
            .where(AgencyReview.agency_id == agency.id)
        )
        or 0
    )
    review_avg_raw = db.scalar(
        select(func.avg(AgencyReview.rating)).where(AgencyReview.agency_id == agency.id)
    )
    review_avg = round(float(review_avg_raw), 1) if review_avg_raw else 0.0

    work_days_str = agency.working_days or "Pzt,Sal,Çar,Per,Cum,Cmt"
    work_days = [d.strip() for d in work_days_str.split(",") if d.strip()]

    return {
        "id": agency.id,
        "name": agency.name,
        "authorized_person": agency.authorized_person,
        "city": agency.city or "",
        "district": agency.district or "",
        "neighborhood": agency.neighborhood or "",
        "address": agency.address,
        "phone": agency.phone,
        "mobile_phone": agency.mobile_phone or "",
        "fax": agency.fax or "",
        "tax_office": agency.tax_office or "",
        "tax_number": agency.tax_number or "",
        "ttbs_document_no": agency.ttbs_document_no,
        "is_ttbs_verified": agency.is_ttbs_verified,
        "ttbs_status": agency.ttbs_status
        or ("APPROVED" if agency.is_ttbs_verified else "PENDING_APPROVAL"),
        "logo_url": agency.logo_url or "",
        "description": agency.description or "",
        "working_hours": {
            "start_hour": agency.work_start_hour or 9,
            "end_hour": agency.work_end_hour or 18,
            "break_start_hour": agency.break_start_hour,
            "break_end_hour": agency.break_end_hour,
            "working_days": work_days,
        },
        "review_stats": {
            "average": review_avg,
            "count": int(review_count),
        },
        "advisors": serialize_agency_advisors(agency, db),
        "stats": {
            "property_count": property_count,
            "active_property_count": active_property_count,
            "customer_count": customer_count,
            "appointment_count": appointment_count,
        },
    }


def serialize_sell_request(customer: Customer, agency: Agency) -> dict:
    raw_notes = customer.notes or ""
    match = _SELL_REQUEST_NOTES_RE.match(raw_notes)
    if match:
        listing_type = match.group("listing_type")
        property_type = match.group("property_type")
        room_count = match.group("room_count").strip()
        gross_sqm = int(match.group("gross_sqm"))
        expected_price = float(match.group("expected_price").replace(",", ""))
        neighborhood = match.group("neighborhood").strip()
        district = match.group("district").strip()
        city = match.group("city").strip()
    else:
        listing_type = "SATILIK" if customer.customer_type == "SATICI" else "KIRALIK"
        property_type = "DAIRE"
        room_count = "3+1"
        gross_sqm = 0
        expected_price = 0.0
        neighborhood = agency.neighborhood or ""
        district = agency.district or ""
        city = agency.city or ""

    return {
        "reference_no": f"BASVURU-{agency.id:02d}-{customer.id:04d}",
        "agency_id": agency.id,
        "agency_name": agency.name,
        "customer_id": customer.id,
        "owner_full_name": f"{customer.first_name} {customer.last_name}".strip(),
        "mobile_phone": customer.mobile_phone,
        "email": customer.email or "",
        "tc_identity_no": customer.tc_identity_no or "",
        "listing_type": listing_type,
        "property_type": property_type,
        "room_count": room_count,
        "gross_sqm": gross_sqm,
        "expected_price": expected_price,
        "city": city,
        "district": district,
        "neighborhood": neighborhood,
        "notes": raw_notes,
        "status": customer.sell_request_status or "PENDING",
        "rejection_reason": customer.sell_request_rejection_reason or "",
        "property_id": customer.sell_request_property_id,
        "created_at": customer.created_at.isoformat() if customer.created_at else "",
    }

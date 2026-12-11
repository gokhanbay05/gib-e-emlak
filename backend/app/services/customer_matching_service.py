from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.validators import normalize_turkish_search
from app.models import Customer, Property, User
from app.services.customer_serializer import get_customer_types, parse_demand
from app.services.property_serializer import serialize_property


def match_customer_to_properties(
    customer: Customer, current_user: User, db: Session
) -> dict:
    """Alıcı/Kiracı müşteri taleplerine göre ofisin aktif portföyünden AI eşleştirme sonuçları üretir."""
    types_list = get_customer_types(customer)
    allowed_listing_types: set[str] = set()
    if "ALICI" in types_list:
        allowed_listing_types.add("SATILIK")
    if "KIRACI" in types_list:
        allowed_listing_types.add("KIRALIK")

    if not allowed_listing_types:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Yapay zekâ mülk eşleştirmesi yalnızca Alıcı veya Kiracı tipindeki müşteriler için çalışır.",
        )

    demand = parse_demand(customer) or {}
    props = db.scalars(
        select(Property).where(
            Property.agency_id == current_user.agency_id,
            Property.status == "AKTIF",
            Property.listing_type.in_(list(allowed_listing_types)),
        )
    ).all()

    req_prop_type = (demand.get("property_type") or "").strip().upper()
    req_min_budget = demand.get("min_budget")
    req_max_budget = demand.get("max_budget")
    req_city = normalize_turkish_search(demand.get("city") or "")
    req_district = normalize_turkish_search(demand.get("district") or "")
    req_room = (demand.get("room_count") or "").strip()
    req_text = normalize_turkish_search(
        f"{demand.get('extra_notes') or ''} {customer.notes or ''}"
    )

    matches = []
    for prop in props:
        score = 40
        reasons: list[str] = []

        if prop.listing_type == "SATILIK" and "ALICI" in types_list:
            reasons.append("Alıcı talebine uygun satılık portföy")
        elif prop.listing_type == "KIRALIK" and "KIRACI" in types_list:
            reasons.append("Kiracı talebine uygun kiralık portföy")

        if req_prop_type and req_prop_type != "ALL":
            if prop.property_type == req_prop_type:
                score += 18
                reasons.append(f"Mülk türü eşleşti ({prop.property_type})")
            else:
                score -= 12

        price_val = float(prop.price)
        if req_min_budget is not None or req_max_budget is not None:
            lo = float(req_min_budget or 0)
            hi = float(req_max_budget or 10**12)
            if lo <= price_val <= hi:
                score += 22
                reasons.append("Bütçe aralığına tam uyumlu")
            elif price_val <= hi * 1.15 and price_val >= lo * 0.85:
                score += 8
                reasons.append("Bütçe aralığına yakın")
            else:
                score -= 15

        if req_city:
            if normalize_turkish_search(prop.city) == req_city:
                score += 12
                reasons.append(f"{prop.city} ili eşleşti")
            else:
                score -= 10

        if req_district:
            if req_district in normalize_turkish_search(prop.district):
                score += 15
                reasons.append(f"{prop.district} ilçesi eşleşti")

        if req_room and req_room != "ALL":
            if prop.room_count == req_room:
                score += 12
                reasons.append(f"{req_room} oda sayısı eşleşti")

        if req_text:
            hay = normalize_turkish_search(
                f"{prop.title} {prop.agent_description} {prop.neighborhood} {prop.district}"
            )
            tokens = [t for t in req_text.split() if len(t) >= 3]
            hits = sum(1 for t in tokens if t in hay)
            if hits > 0:
                score += min(15, hits * 5)
                reasons.append("Müşteri notu / ek isteklerle semantik uyum")

        final_score = max(15, min(99, score))
        matches.append(
            {
                "property": serialize_property(prop, db, include_owner=False),
                "score": final_score,
                "reasons": reasons[:4],
            }
        )

    matches.sort(key=lambda m: (m["score"], m["property"]["id"]), reverse=True)
    return {
        "customer_id": customer.id,
        "customer_name": f"{customer.first_name} {customer.last_name}".strip(),
        "has_demand": bool(demand),
        "matches": matches[:8],
    }

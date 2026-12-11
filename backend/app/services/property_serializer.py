import json
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.constants.property_constants import (
    CITY_COORDS,
    DEFAULT_PROPERTY_FEATURES,
    DISTRICT_COORDS,
    GALLERY_PHOTO_POOL,
    NEIGHBORHOOD_COORDS,
)
from app.core.validators import mask_tc_identity, normalize_tr_search
from app.models import Agency, Customer, Property, User


def format_try_currency(amount: float | int) -> str:
    """Tutarı Türk Lirası formatında (₺1.250.000) biçimlendirir."""
    formatted = f"{int(round(float(amount))):,}".replace(",", ".")
    return f"₺{formatted}"


def serialize_agency_summary(agency: Agency | None) -> dict | None:
    """Emlak işletmesinin özet bilgilerini serileştirir."""
    if agency is None:
        return None
    return {
        "id": agency.id,
        "name": agency.name,
        "authorized_person": agency.authorized_person,
        "phone": agency.phone,
        "mobile_phone": agency.mobile_phone or "",
        "fax": agency.fax or "",
        "tax_office": agency.tax_office or "",
        "tax_number": agency.tax_number or "",
        "city": agency.city or "",
        "district": agency.district or "",
        "neighborhood": agency.neighborhood or "",
        "address": agency.address,
        "ttbs_document_no": agency.ttbs_document_no,
        "is_ttbs_verified": bool(agency.is_ttbs_verified),
        "logo_url": agency.logo_url or "",
    }


def build_property_gallery(prop: Property) -> list[str]:
    """İlan fotoğraf galerisini çözümler; taslakta boş, aksi halde en fazla 5 görsel döner."""
    if prop.images_json:
        try:
            parsed = json.loads(prop.images_json)
            if isinstance(parsed, list):
                valid = [str(u).strip() for u in parsed if str(u).strip()]
                if valid:
                    return valid
        except Exception:
            pass

    raw_primary = (prop.image_url or "").strip()
    if prop.status == "TASLAK" and not raw_primary:
        return []

    primary = raw_primary or GALLERY_PHOTO_POOL[0]
    gallery = [primary]
    seed_idx = (prop.id or 1) * 3
    for offset in range(len(GALLERY_PHOTO_POOL)):
        candidate = GALLERY_PHOTO_POOL[(seed_idx + offset) % len(GALLERY_PHOTO_POOL)]
        if candidate not in gallery:
            gallery.append(candidate)
        if len(gallery) >= 5:
            break
    return gallery


def parse_property_features(prop: Property) -> list[str]:
    """İlanın özellik listesini JSON'dan okur veya emlak türüne göre varsayılanları döner."""
    if prop.features_json:
        try:
            parsed = json.loads(prop.features_json)
            if isinstance(parsed, list):
                return [str(f).strip() for f in parsed if str(f).strip()]
        except Exception:
            pass
    if prop.property_type == "ARSA":
        return ["Müstakil Tapulu", "İmarlı Parsel", "Yola Cepheli", "Altyapısı Hazır"]
    return DEFAULT_PROPERTY_FEATURES


def resolve_property_coords(prop: Property) -> tuple[float, float]:
    """İlan koordinatlarını döner; kayıtlı değilse mahalle/ilçe/il merkezine göre üretir."""
    if prop.latitude is not None and prop.longitude is not None:
        return round(float(prop.latitude), 6), round(float(prop.longitude), 6)
    base = (
        NEIGHBORHOOD_COORDS.get(prop.neighborhood)
        or DISTRICT_COORDS.get(prop.district)
        or CITY_COORDS.get(prop.city)
        or (39.9208, 32.8541)
    )
    pid = prop.id or 1
    # Yaklaşık ~40-60 metrelik küçük cadde içi kaydırma (göl/deniz taşması riski yok)
    lat_jitter = (((pid * 7) % 7) - 3) * 0.0004
    lng_jitter = (((pid * 11) % 7) - 3) * 0.00045
    return round(base[0] + lat_jitter, 5), round(base[1] + lng_jitter, 5)


def serialize_property(
    prop: Property, db: Session, include_owner: bool = False
) -> dict:
    """Gayrimenkul modelini API yanıt sözlüğüne dönüştürür."""
    owner = (prop.owner_customer or db.get(Customer, prop.owner_customer_id)) if include_owner else None
    agency = prop.agency or db.get(Agency, prop.agency_id)
    gallery = build_property_gallery(prop)
    lat, lng = resolve_property_coords(prop)
    building_age = prop.building_age if prop.building_age is not None else ((prop.id or 1) % 8) + 1
    bathroom_count = prop.bathroom_count if prop.bathroom_count is not None else (2 if prop.gross_sqm >= 135 else 1)
    is_credit_eligible = bool(prop.is_credit_eligible) if prop.is_credit_eligible is not None else (prop.listing_type == "SATILIK")
    owner_dict = (
        {
            "id": owner.id,
            "full_name": f"{owner.first_name} {owner.last_name}",
            "mobile_phone": owner.mobile_phone,
            "home_phone": owner.home_phone or "",
            "email": owner.email or "",
            "tc_identity_no": owner.tc_identity_no or "",
            "tc_identity_masked": mask_tc_identity(owner.tc_identity_no),
            "is_tc_verified": owner.is_tc_verified,
            "customer_type": owner.customer_type,
        }
        if include_owner and owner
        else None
    )

    return {
        "id": prop.id,
        "agency_id": prop.agency_id,
        "owner_customer_id": prop.owner_customer_id,
        "title": prop.title,
        "listing_type": prop.listing_type,
        "property_type": prop.property_type,
        "gross_sqm": prop.gross_sqm,
        "net_sqm": prop.net_sqm,
        "room_count": prop.room_count,
        "floor_number": prop.floor_number,
        "building_floors": prop.building_floors,
        "heating_type": prop.heating_type,
        "price": float(prop.price),
        "city": prop.city,
        "district": prop.district,
        "neighborhood": prop.neighborhood,
        "address_detail": prop.address_detail,
        "agent_description": prop.agent_description,
        "status": prop.status,
        "status_changed_at": prop.status_changed_at.isoformat() if prop.status_changed_at else "",
        "is_owner_id_verified": prop.is_owner_id_verified,
        "image_url": gallery[0] if gallery else "",
        "images": gallery,
        "building_age": building_age,
        "bathroom_count": bathroom_count,
        "is_credit_eligible": is_credit_eligible,
        "is_furnished": bool(prop.is_furnished) if prop.is_furnished is not None else False,
        "deed_status": prop.deed_status or "Kat Mülkiyetli",
        "usage_status": prop.usage_status or "Boş / Hemen Teslim",
        "features": parse_property_features(prop),
        "advisor_name": prop.advisor_name or "",
        "latitude": lat,
        "longitude": lng,
        "created_at": prop.created_at.isoformat() if prop.created_at else "",
        "owner": owner_dict,
        "agency": serialize_agency_summary(agency),
    }


def _matches_property_filters(
    p: Property,
    filters: dict,
    is_owner_agent_scope: bool,
    current_user: User | None,
    db: Session,
) -> bool:
    lt = (filters.get("listing_type") or "").strip().upper()
    if lt and lt != "ALL" and p.listing_type != lt:
        return False
    pt = (filters.get("property_type") or "").strip().upper()
    if pt and pt != "ALL" and p.property_type != pt:
        return False
    st = (filters.get("status") or "").strip().upper()
    if is_owner_agent_scope and st and st != "ALL" and p.status != st:
        return False
    if filters.get("owner_customer_id") is not None and p.owner_customer_id != filters["owner_customer_id"]:
        return False
    if filters.get("city") and filters["city"].strip():
        if normalize_tr_search(filters["city"].strip()) != normalize_tr_search(p.city):
            return False
    if filters.get("district") and filters["district"].strip():
        if normalize_tr_search(filters["district"].strip()) != normalize_tr_search(p.district):
            return False
    if filters.get("neighborhood") and filters["neighborhood"].strip():
        nb_norm = normalize_tr_search(filters["neighborhood"].strip())
        p_nb = normalize_tr_search(p.neighborhood)
        if nb_norm not in p_nb and p_nb not in nb_norm:
            return False
    if filters.get("min_price") is not None and float(p.price) < float(filters["min_price"]):
        return False
    if filters.get("max_price") is not None and float(p.price) > float(filters["max_price"]):
        return False
    if filters.get("min_sqm") is not None and p.gross_sqm < filters["min_sqm"]:
        return False
    if filters.get("max_sqm") is not None and p.gross_sqm > filters["max_sqm"]:
        return False
    rc = (filters.get("room_count") or "").strip()
    if rc and rc != "ALL" and p.room_count != rc:
        return False
    if filters.get("floor_number") is not None and p.floor_number != filters["floor_number"]:
        return False
    if filters.get("building_floors") is not None and p.building_floors != filters["building_floors"]:
        return False
    ht = (filters.get("heating_type") or "").strip().upper()
    if ht and ht != "ALL" and p.heating_type != ht:
        return False
    search = filters.get("search")
    if search and search.strip():
        q = normalize_tr_search(search.strip())
        can_see_owner = bool(
            current_user and current_user.role == "AGENT" and current_user.agency_id == p.agency_id
        )
        owner_text = ""
        if can_see_owner:
            owner = p.owner_customer or db.get(Customer, p.owner_customer_id)
            if owner:
                owner_text = f"{owner.first_name} {owner.last_name} {owner.mobile_phone}"
        haystack = normalize_tr_search(
            f"{p.title} {p.city} {p.district} {p.neighborhood} "
            f"{p.address_detail} {p.agent_description} {owner_text}"
        )
        if q not in haystack:
            return False
    return True


def query_and_serialize_properties(
    *,
    agency_id: int | None,
    filters: dict,
    sort_by: str,
    sort_dir: str,
    current_user: User | None,
    db: Session,
) -> dict:
    """Portföy ilanlarını yetki kapsamına göre sorgular, filtreler, sıralar ve serileştirir."""
    is_owner_agent_scope = bool(
        current_user
        and current_user.role == "AGENT"
        and agency_id is not None
        and current_user.agency_id is not None
        and int(current_user.agency_id) == int(agency_id)
    )
    stmt = select(Property).order_by(Property.created_at.desc(), Property.id.desc())
    if agency_id is not None:
        stmt = stmt.where(Property.agency_id == agency_id)
    if not is_owner_agent_scope:
        stmt = stmt.where(Property.status == "AKTIF")

    scoped_props = list(db.scalars(stmt).all())
    counts = {"ALL": len(scoped_props), "TASLAK": 0, "AKTIF": 0, "SATILDI": 0, "KIRALANDI": 0, "PASIF": 0}
    for item in scoped_props:
        if item.status in counts:
            counts[item.status] += 1

    filtered = [
        p
        for p in scoped_props
        if _matches_property_filters(p, filters, is_owner_agent_scope, current_user, db)
    ]

    reverse = (sort_dir or "desc").strip().lower() == "desc"
    sf = (sort_by or "created_at").strip().lower()
    if sf == "price":
        filtered.sort(key=lambda p: (float(p.price), p.id), reverse=reverse)
    elif sf in {"gross_sqm", "sqm"}:
        filtered.sort(key=lambda p: (p.gross_sqm, p.id), reverse=reverse)
    elif sf == "net_sqm":
        filtered.sort(key=lambda p: (p.net_sqm, p.id), reverse=reverse)
    else:
        filtered.sort(key=lambda p: (p.created_at.isoformat() if p.created_at else "", p.id), reverse=reverse)

    return {
        "properties": [
            serialize_property(
                p,
                db,
                include_owner=bool(
                    current_user and current_user.role == "AGENT" and current_user.agency_id == p.agency_id
                ),
            )
            for p in filtered
        ],
        "counts": counts,
    }

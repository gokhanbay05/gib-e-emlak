import json
import re
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import assert_agency_access, require_agent
from app.core.validators import (
    DIGIT_RE,
    EMAIL_RE,
    mask_tc_identity,
    normalize_and_validate_phone,
    normalize_turkish_search,
    turkish_sort_key,
    validate_tc_identity_no,
)
from app.models import Agency, Appointment, Customer, Property, User
from app.schemas.customer import (
    CustomerCreateRequest,
    CustomerDemandSchema,
    CustomerUpdateRequest,
)

router = APIRouter(prefix="/api/customers", tags=["Müşteri Tanımı (GİB Madde 2)"])

VALID_CUSTOMER_TYPES = ("ALICI", "SATICI", "KIRALAYAN", "KIRACI")


def _get_customer_types(customer: Customer) -> list[str]:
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


def _parse_demand(customer: Customer) -> dict | None:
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
    types_list = _get_customer_types(customer)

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
        "demand": _parse_demand(customer),
        "source": customer.source,
        "notes": customer.notes or "",
        "property_count": int(property_count),
        "appointment_count": int(appointment_count),
        "created_at": customer.created_at.isoformat() if customer.created_at else "",
    }


def _validate_customer_fields(
    *,
    first_name: str,
    last_name: str,
    mobile_phone: str,
    home_phone: str | None,
    email: str | None,
    tc_identity_no: str | None,
    customer_type: str,
    customer_types: list[str] | None,
    demand: CustomerDemandSchema | None,
    notes: str | None,
    agency_id: int | None = None,
    check_agency: bool = False,
    exclude_customer_id: int | None = None,
    db: Session,
) -> dict:
    field_errors: dict[str, str] = {}

    if check_agency:
        if agency_id is None or db.get(Agency, agency_id) is None:
            field_errors["agency_id"] = "Geçerli bir emlak işletmesi seçilmelidir."

    cleaned_first = (first_name or "").strip()
    if len(cleaned_first) < 2:
        field_errors["first_name"] = "Ad alanı en az 2 karakter olmalıdır."
    elif len(cleaned_first) > 50:
        field_errors["first_name"] = "Ad alanı en fazla 50 karakter olabilir."
    elif DIGIT_RE.search(cleaned_first):
        field_errors["first_name"] = "Ad alanı rakam içeremez."

    cleaned_last = (last_name or "").strip()
    if len(cleaned_last) < 2:
        field_errors["last_name"] = "Soyad alanı en az 2 karakter olmalıdır."
    elif len(cleaned_last) > 50:
        field_errors["last_name"] = "Soyad alanı en fazla 50 karakter olabilir."
    elif DIGIT_RE.search(cleaned_last):
        field_errors["last_name"] = "Soyad alanı rakam içeremez."

    mob_ok, formatted_mobile, mob_err = normalize_and_validate_phone(
        mobile_phone, is_mobile=True
    )
    if not mob_ok:
        field_errors["mobile_phone"] = mob_err

    # BR-2.2: Çoklu müşteri tipi desteği
    raw_types = (
        customer_types
        if customer_types and len(customer_types) > 0
        else [customer_type]
    )
    normalized_types = list(
        dict.fromkeys(
            (t or "").strip().upper()
            for t in raw_types
            if (t or "").strip().upper() in VALID_CUSTOMER_TYPES
        )
    )
    if not normalized_types:
        field_errors["customer_type"] = (
            "BR-2.2: En az bir geçerli müşteri tipi seçiniz "
            "(Alıcı, Satıcı, Kiralık Mülk Sahibi veya Kiracı)."
        )

    formatted_home: str | None = None
    if home_phone and home_phone.strip():
        home_ok, normalized_home, home_err = normalize_and_validate_phone(
            home_phone, is_mobile=False
        )
        if not home_ok:
            field_errors["home_phone"] = f"Ev telefonu geçersiz: {home_err}"
        else:
            formatted_home = normalized_home

    cleaned_email: str | None = None
    if email and email.strip():
        candidate_email = email.strip().lower()
        if not EMAIL_RE.match(candidate_email):
            field_errors["email"] = "Lütfen geçerli bir e-posta adresi giriniz."
        else:
            cleaned_email = candidate_email

    # BR-2.5: Satıcı veya Kiralayan için T.C. Kimlik No zorunludur
    needs_tc = any(t in {"SATICI", "KIRALAYAN"} for t in normalized_types)
    cleaned_tc: str | None = None
    is_tc_verified = False
    if tc_identity_no and tc_identity_no.strip():
        tc_ok, normalized_tc, tc_err = validate_tc_identity_no(tc_identity_no)
        if not tc_ok:
            field_errors["tc_identity_no"] = tc_err
        else:
            cleaned_tc = normalized_tc
            is_tc_verified = True
    elif needs_tc:
        field_errors["tc_identity_no"] = (
            "BR-2.5: Satıcı ve Kiralık Mülk Sahibi müşteri tipleri için "
            "11 haneli T.C. Kimlik Numarası zorunludur."
        )

    if notes and len(notes.strip()) > 500:
        field_errors["notes"] = "Danışman notu en fazla 500 karakter olabilir."

    demand_dict: dict | None = None
    if demand is not None:
        if (
            demand.min_budget is not None
            and demand.max_budget is not None
            and demand.min_budget > demand.max_budget
        ):
            field_errors["demand_budget"] = (
                "Minimum bütçe maksimum bütçeden büyük olamaz."
            )
        else:
            demand_dict = {
                "property_type": (demand.property_type or "").strip().upper() or None,
                "min_budget": demand.min_budget,
                "max_budget": demand.max_budget,
                "city": (demand.city or "").strip() or None,
                "district": (demand.district or "").strip() or None,
                "room_count": (demand.room_count or "").strip() or None,
                "extra_notes": (demand.extra_notes or "").strip()[:300] or None,
            }
            if not any(v is not None for v in demand_dict.values()):
                demand_dict = None

    if field_errors:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "message": next(iter(field_errors.values())),
                "field_errors": field_errors,
            },
        )

    # BR-2.3: Aynı ofiste cep telefonu tekilliği
    if agency_id is not None:
        target_digits = re.sub(r"\D", "", formatted_mobile)
        existing_in_agency = db.scalars(
            select(Customer).where(Customer.agency_id == agency_id)
        ).all()
        for existing in existing_in_agency:
            if exclude_customer_id is not None and existing.id == exclude_customer_id:
                continue
            if re.sub(r"\D", "", existing.mobile_phone or "") == target_digits:
                full_existing = f"{existing.first_name} {existing.last_name}".strip()
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail={
                        "message": (
                            f"BR-2.3: Bu cep telefonu numarası ofisinizde "
                            f"'{full_existing}' adıyla zaten kayıtlı."
                        ),
                        "existing_customer_id": existing.id,
                        "existing_customer_name": full_existing,
                        "field_errors": {
                            "mobile_phone": (
                                f"Bu telefon numarası zaten kayıtlı ({full_existing})."
                            )
                        },
                    },
                )

    cleaned_notes = notes.strip() if notes and notes.strip() else None

    return {
        "first_name": cleaned_first,
        "last_name": cleaned_last,
        "mobile_phone": formatted_mobile,
        "home_phone": formatted_home,
        "email": cleaned_email,
        "tc_identity_no": cleaned_tc,
        "is_tc_verified": is_tc_verified,
        "customer_type": normalized_types[0],
        "customer_types": ",".join(normalized_types),
        "demand_json": json.dumps(demand_dict, ensure_ascii=False)
        if demand_dict
        else None,
        "notes": cleaned_notes,
    }


def _matches_search(item: dict, raw_search: str) -> bool:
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


def _assert_customer_access(
    current_user: User,
    customer: Customer,
    db: Session,
    *,
    require_owner: bool = False,
) -> None:
    """NFR-2.1 / BR-2.1: Ajan yalnızca kendi ajansına ait (veya salt-okunur erişimde randevusu olan) müşterilere erişebilir."""
    if (
        customer.agency_id is not None
        and current_user.agency_id is not None
        and int(customer.agency_id) == int(current_user.agency_id)
    ):
        return
    if require_owner:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="BR-2.1: Bu işlem yalnızca müşterinin kayıtlı olduğu emlak işletmesi tarafından yapılabilir.",
        )
    has_appt = db.scalar(
        select(Appointment.id)
        .where(
            Appointment.agency_id == current_user.agency_id,
            Appointment.customer_id == customer.id,
        )
        .limit(1)
    )
    if has_appt is not None:
        return
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Bu müşteri kaydına erişim yetkiniz bulunmamaktadır.",
    )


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
    from sqlalchemy import or_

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
        for t in _get_customer_types(cust):
            if t in counts:
                counts[t] += 1

    normalized_type = (customer_type or "").strip().upper()
    if normalized_type in VALID_CUSTOMER_TYPES:
        filtered_models = [
            c for c in scoped_customers if normalized_type in _get_customer_types(c)
        ]
    else:
        filtered_models = list(scoped_customers)

    serialized = [serialize_customer(c, db) for c in filtered_models]

    if search and search.strip():
        serialized = [item for item in serialized if _matches_search(item, search)]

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
    _assert_customer_access(current_user, customer, db)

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


@router.post("", status_code=status.HTTP_201_CREATED)
def create_customer(
    payload: CustomerCreateRequest,
    current_user: User = Depends(require_agent),
    db: Session = Depends(get_db),
) -> dict:
    assert_agency_access(current_user, payload.agency_id)
    cleaned = _validate_customer_fields(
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
    _assert_customer_access(current_user, customer, db, require_owner=True)

    cleaned = _validate_customer_fields(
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
    _assert_customer_access(current_user, customer, db, require_owner=True)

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
                f"BR-2.4: Bu müşteriye bağlı {owned_count} adet mülk kaydı bulunduğu için "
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
    from app.routers.properties import serialize_property

    customer = db.get(Customer, customer_id)
    if customer is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Müşteri kaydı bulunamadı.",
        )
    _assert_customer_access(current_user, customer, db, require_owner=True)

    types_list = _get_customer_types(customer)
    allowed_listing_types: set[str] = set()
    if "ALICI" in types_list:
        allowed_listing_types.add("SATILIK")
    if "KIRACI" in types_list:
        allowed_listing_types.add("KIRALIK")

    if not allowed_listing_types:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="BR-2.6: Yapay zekâ mülk eşleştirmesi yalnızca Alıcı veya Kiracı tipindeki müşteriler için çalışır.",
        )

    demand = _parse_demand(customer) or {}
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

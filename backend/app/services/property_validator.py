import json
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.constants.property_constants import (
    DEFAULT_PROPERTY_FEATURES,
    VALID_HEATING_TYPES,
    VALID_LISTING_TYPES,
    VALID_PROPERTY_TYPES,
    VALID_ROOM_COUNTS,
    VALID_STATUSES,
)
from app.core.database import utc_now
from app.core.validators import validate_tc_identity_no
from app.models import Agency, ChatThread, Customer, Property, User
from app.schemas.property import PropertyCreateRequest, PropertyUpdateRequest


def validate_and_resolve_property(
    payload: PropertyCreateRequest | PropertyUpdateRequest,
    agency_id: int,
    db: Session,
) -> tuple[Customer, str | None, bool, list[str]]:
    """İlan oluşturma/güncelleme verilerini doğrular ve mülk sahibi ile görselleri çözer."""
    if db.get(Agency, agency_id) is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Emlak işletmesi kaydı bulunamadı.",
        )

    field_errors: dict[str, str] = {}
    prop_status = payload.status.strip().upper()
    is_draft = prop_status == "TASLAK"

    # BR-03: Sahipsiz Ev Olmaz
    owner_err = "Sahipsiz gayrimenkul kaydedilemez. Lütfen geçerli bir mülk sahibi seçiniz."
    owner: Customer | None = None
    if not payload.owner_customer_id or payload.owner_customer_id <= 0:
        field_errors["owner_customer_id"] = owner_err
    else:
        owner = db.get(Customer, payload.owner_customer_id)
        if owner is None or (owner.agency_id is not None and owner.agency_id != agency_id):
            owner = None
            field_errors["owner_customer_id"] = owner_err
        else:
            raw_types = (
                [t.strip().upper() for t in owner.customer_types.split(",") if t.strip()]
                if owner.customer_types
                else []
            )
            if owner.customer_type:
                raw_types.append(owner.customer_type.strip().upper())
            if not any(t in {"SATICI", "KIRALAYAN"} for t in raw_types):
                field_errors["owner_customer_id"] = (
                    "Seçilen mülk sahibi 'Satıcı' veya 'Kiralık Mülk Sahibi' müşteri tipinde olmalıdır."
                )

    # BR-04 & BR-3.2: İlan Yüklerken Kimlik Doğrulama
    candidate_tc = (
        payload.owner_tc_identity_no.strip()
        if payload.owner_tc_identity_no and payload.owner_tc_identity_no.strip()
        else (owner.tc_identity_no.strip() if owner is not None and owner.tc_identity_no else "")
    )
    tc_ok, cleaned_tc, _tc_err = validate_tc_identity_no(candidate_tc)
    if not tc_ok and not is_draft:
        field_errors["owner_tc_identity_no"] = (
            "Mülk sahibinin 11 haneli T.C. Kimlik Numarası doğrulanmadan "
            "ilan yayına alınamaz; yalnızca Taslak olarak kaydedilebilir."
        )

    title_str = payload.title.strip()
    min_title = 5 if is_draft else 10
    if len(title_str) < min_title:
        field_errors["title"] = f"İlan başlığı en az {min_title} karakter olmalıdır."
    elif len(title_str) > 100:
        field_errors["title"] = "İlan başlığı en fazla 100 karakter olabilir."

    listing_type = payload.listing_type.strip().upper()
    if listing_type not in VALID_LISTING_TYPES:
        field_errors["listing_type"] = "Geçerli bir işlem türü seçiniz (Satılık / Kiralık)."

    property_type = payload.property_type.strip().upper()
    if property_type not in VALID_PROPERTY_TYPES:
        field_errors["property_type"] = "Geçerli bir emlak türü seçiniz."

    room_count = (payload.room_count or "").strip()
    if property_type == "ARSA":
        if room_count not in {"", "-"} and room_count not in VALID_ROOM_COUNTS:
            field_errors["room_count"] = "Geçerli bir oda sayısı seçiniz."
    elif room_count not in VALID_ROOM_COUNTS:
        field_errors["room_count"] = "Geçerli bir oda sayısı seçiniz."

    if payload.bathroom_count is not None and payload.bathroom_count < 0:
        field_errors["bathroom_count"] = "Banyo sayısı 0 veya daha büyük olmalıdır."

    heating_type = payload.heating_type.strip().upper()
    if heating_type not in VALID_HEATING_TYPES:
        field_errors["heating_type"] = "Geçerli bir ısınma türü seçiniz."

    if prop_status not in VALID_STATUSES:
        field_errors["status"] = "Geçerli bir ilan durumu seçiniz."
    elif listing_type == "SATILIK" and prop_status == "KIRALANDI":
        field_errors["status"] = "Satılık ilan 'Kiralandı' durumuna alınamaz."
    elif listing_type == "KIRALIK" and prop_status == "SATILDI":
        field_errors["status"] = "Kiralık ilan 'Satıldı' durumuna alınamaz."

    if payload.gross_sqm <= 0:
        field_errors["gross_sqm"] = "Brüt m² 0'dan büyük olmalıdır."
    if payload.net_sqm <= 0:
        field_errors["net_sqm"] = "Net m² 0'dan büyük olmalıdır."
    elif payload.gross_sqm > 0 and payload.net_sqm > payload.gross_sqm:
        field_errors["net_sqm"] = "Net m² değeri brüt m² değerinden büyük olamaz."

    if property_type == "ARSA":
        if payload.building_floors < 0:
            field_errors["building_floors"] = "Bina toplam kat sayısı 0 veya daha büyük olmalıdır."
        if payload.floor_number < 0:
            field_errors["floor_number"] = "Arsa için bulunduğu kat 0 veya daha büyük olmalıdır."
        elif payload.building_floors >= 0 and payload.floor_number > payload.building_floors:
            field_errors["floor_number"] = "Bulunduğu kat bina toplam kat sayısından büyük olamaz."
    else:
        if payload.building_floors < 1:
            field_errors["building_floors"] = "Bina toplam kat sayısı en az 1 olmalıdır."
        if payload.floor_number < -3:
            field_errors["floor_number"] = "Bulunduğu kat bilgisi geçersizdir."
        elif payload.building_floors >= 1 and payload.floor_number > payload.building_floors:
            field_errors["floor_number"] = "Bulunduğu kat bina toplam kat sayısından büyük olamaz."

    if payload.price <= 0:
        field_errors["price"] = "İlan fiyatı 0 TL'den büyük olmalıdır."
    if not payload.city.strip():
        field_errors["city"] = "Lütfen il seçiniz."
    if not payload.district.strip():
        field_errors["district"] = "Lütfen ilçe seçiniz."
    if not payload.neighborhood.strip():
        field_errors["neighborhood"] = "Lütfen mahalle seçiniz."
    if len(payload.address_detail.strip()) < 5:
        field_errors["address_detail"] = "Açık adres detayı en az 5 karakter olmalıdır."
    elif len(payload.address_detail.strip()) > 300:
        field_errors["address_detail"] = "Açık adres detayı en fazla 300 karakter olabilir."

    desc_str = payload.agent_description.strip()
    min_desc = 10 if is_draft else 50
    if len(desc_str) < min_desc:
        field_errors["agent_description"] = f"Emlakçı özel tasviri en az {min_desc} karakter olmalıdır."
    elif len(desc_str) > 2000:
        field_errors["agent_description"] = "Emlakçı özel tasviri en fazla 2000 karakter olabilir."

    cleaned_images: list[str] = []
    if payload.image_url and payload.image_url.strip():
        cleaned_images.append(payload.image_url.strip())
    for u in payload.images or []:
        u_clean = (u or "").strip()
        if u_clean and u_clean not in cleaned_images:
            cleaned_images.append(u_clean)

    if not is_draft and len(cleaned_images) < 1:
        field_errors["images"] = "İlanın yayına alınabilmesi için en az 1 fotoğraf yüklenmelidir."
    elif len(cleaned_images) > 20:
        field_errors["images"] = "Bir ilana en fazla 20 fotoğraf yüklenebilir."

    if field_errors or owner is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"message": next(iter(field_errors.values())), "field_errors": field_errors},
        )
    return owner, (cleaned_tc if tc_ok else None), tc_ok, cleaned_images


def validate_property_status_transition(prop: Property, next_status: str) -> None:
    """İlan durum geçiş kurallarını doğrular."""
    if next_status not in VALID_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"message": "Geçersiz ilan durumu seçildi.", "field_errors": {"status": "Geçerli bir ilan durumu seçiniz."}},
        )
    if prop.listing_type == "SATILIK" and next_status == "KIRALANDI":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Satılık ilan 'Kiralandı' durumuna alınamaz.")
    if prop.listing_type == "KIRALIK" and next_status == "SATILDI":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Kiralık ilan 'Satıldı' durumuna alınamaz.")
    if next_status == "AKTIF":
        if not prop.is_owner_id_verified:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Mülk sahibi kimliği doğrulanmadan taslak ilan yayına alınamaz.")
        if not prop.image_url and not prop.images_json:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="İlanı yayına almak için en az 1 fotoğraf eklemelisiniz.")


def sync_owner_verification(owner: Customer, agency_id: int, cleaned_tc: str | None) -> None:
    """Mülk sahibinin ajans bağlantısı ve doğrulanmış T.C. kimlik bilgisini günceller."""
    if owner.agency_id is None:
        owner.agency_id = agency_id
    if cleaned_tc:
        owner.tc_identity_no = cleaned_tc
        owner.is_tc_verified = True


def _extract_core_property_attrs(
    payload: PropertyCreateRequest | PropertyUpdateRequest,
    owner: Customer,
    tc_verified: bool,
    cleaned_images: list[str],
) -> dict:
    return {
        "owner_customer_id": owner.id,
        "title": payload.title.strip(),
        "listing_type": payload.listing_type.strip().upper(),
        "property_type": payload.property_type.strip().upper(),
        "gross_sqm": payload.gross_sqm,
        "net_sqm": payload.net_sqm,
        "room_count": payload.room_count.strip(),
        "floor_number": payload.floor_number,
        "building_floors": payload.building_floors,
        "heating_type": payload.heating_type.strip().upper(),
        "price": payload.price,
        "city": payload.city.strip(),
        "district": payload.district.strip(),
        "neighborhood": payload.neighborhood.strip(),
        "address_detail": payload.address_detail.strip(),
        "agent_description": payload.agent_description.strip(),
        "status": payload.status.strip().upper(),
        "is_owner_id_verified": tc_verified,
        "image_url": cleaned_images[0] if cleaned_images else None,
        "images_json": json.dumps(cleaned_images, ensure_ascii=False) if cleaned_images else None,
    }


def build_new_property_record(
    *,
    payload: PropertyCreateRequest,
    owner: Customer,
    tc_verified: bool,
    cleaned_images: list[str],
    current_user: User,
    db: Session,
) -> Property:
    """Doğrulanmış verilerden yeni bir Property ORM nesnesi oluşturur."""
    attrs = _extract_core_property_attrs(payload, owner, tc_verified, cleaned_images)
    cleaned_features = (
        [f.strip() for f in (payload.features or []) if f and f.strip()]
        if payload.features is not None
        else DEFAULT_PROPERTY_FEATURES
    )
    assigned_advisor = (payload.advisor_name or "").strip() or None
    ag_obj = db.get(Agency, payload.agency_id)
    if ag_obj and (current_user.full_name or "").strip() != (ag_obj.authorized_person or "").strip():
        assigned_advisor = current_user.full_name
    elif not assigned_advisor:
        assigned_advisor = current_user.full_name

    new_prop = Property(
        agency_id=payload.agency_id,
        **attrs,
        building_age=payload.building_age if payload.building_age is not None else 3,
        bathroom_count=payload.bathroom_count if payload.bathroom_count is not None else 1,
        is_credit_eligible=bool(payload.is_credit_eligible) if payload.is_credit_eligible is not None else True,
        is_furnished=bool(payload.is_furnished) if payload.is_furnished is not None else False,
        deed_status=(payload.deed_status or "Kat Mülkiyetli").strip(),
        usage_status=(payload.usage_status or "Boş / Hemen Teslim").strip(),
        features_json=json.dumps(cleaned_features, ensure_ascii=False),
        advisor_name=assigned_advisor,
        latitude=payload.latitude,
        longitude=payload.longitude,
        status_changed_at=utc_now() if attrs["status"] in {"SATILDI", "KIRALANDI"} else None,
    )
    db.add(new_prop)
    db.flush()
    if owner.sell_request_status == "APPROVED" and owner.sell_request_property_id is None:
        owner.sell_request_property_id = new_prop.id
        sell_thread = db.scalar(
            select(ChatThread).where(
                ChatThread.agency_id == payload.agency_id,
                ChatThread.customer_id == owner.id,
                ChatThread.thread_type == "SELL_INQUIRY",
            )
        )
        if sell_thread is not None and sell_thread.property_id is None:
            sell_thread.property_id = new_prop.id
    return new_prop


def apply_property_update_fields(
    *,
    prop: Property,
    payload: PropertyUpdateRequest,
    owner: Customer,
    tc_verified: bool,
    cleaned_images: list[str],
) -> None:
    """Doğrulanmış güncelleme verilerini mevcut Property kaydına uygular."""
    prev_status = prop.status
    attrs = _extract_core_property_attrs(payload, owner, tc_verified, cleaned_images)
    for key, val in attrs.items():
        setattr(prop, key, val)

    next_status = attrs["status"]
    if next_status in {"SATILDI", "KIRALANDI"} and prev_status != next_status:
        prop.status_changed_at = utc_now()
    elif next_status not in {"SATILDI", "KIRALANDI"}:
        prop.status_changed_at = None

    if payload.building_age is not None:
        prop.building_age = payload.building_age
    if payload.bathroom_count is not None:
        prop.bathroom_count = payload.bathroom_count
    if payload.is_credit_eligible is not None:
        prop.is_credit_eligible = bool(payload.is_credit_eligible)
    if payload.is_furnished is not None:
        prop.is_furnished = bool(payload.is_furnished)
    if payload.deed_status is not None:
        prop.deed_status = payload.deed_status.strip() or "Kat Mülkiyetli"
    if payload.usage_status is not None:
        prop.usage_status = payload.usage_status.strip() or "Boş / Hemen Teslim"
    if payload.features is not None:
        prop.features_json = json.dumps([f.strip() for f in payload.features if f and f.strip()], ensure_ascii=False)
    if payload.advisor_name is not None:
        prop.advisor_name = payload.advisor_name.strip() or None
    if payload.latitude is not None and payload.longitude is not None:
        prop.latitude, prop.longitude = payload.latitude, payload.longitude

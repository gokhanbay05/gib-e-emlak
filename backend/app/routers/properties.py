from datetime import datetime, timezone
import html
import random
from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import HTMLResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db, utc_now
from app.core.security import assert_agency_access, get_optional_user, require_agent
from app.core.validators import (
    DEFAULT_PROPERTY_IMAGES,
    mask_tc_identity,
    normalize_tr_search,
    validate_tc_identity_no,
)
from app.models import Agency, Appointment, ChatThread, Customer, Favorite, Property, User
from app.schemas.property import (
    PropertyCreateRequest,
    PropertyStatusUpdateRequest,
    PropertyUpdateRequest,
)

router = APIRouter(
    prefix="/api/properties",
    tags=["Portföy, Detaylı Arama & Yazıcı Çıktısı"],
)

def _get_authorized_seeker_customer(
    db: Session,
    prop: Property,
    customer_id: int | None,
    is_owner_agent: bool,
) -> Customer | None:
    if customer_id is None or not is_owner_agent:
        return None
    seeker = db.get(Customer, customer_id)
    if seeker is None:
        return None
    same_agency = seeker.agency_id is not None and int(seeker.agency_id) == int(prop.agency_id)
    has_agency_appt = (
        db.scalar(
            select(Appointment.id)
            .where(
                Appointment.customer_id == seeker.id,
                Appointment.agency_id == prop.agency_id,
            )
            .limit(1)
        )
        is not None
    )
    if not (same_agency or has_agency_appt):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Bu müşterinin bilgilerini bu ofisin bilgi fişine ekleme yetkiniz yok.",
        )
    return seeker


VALID_LISTING_TYPES = {"SATILIK", "KIRALIK"}
VALID_PROPERTY_TYPES = {"DAIRE", "MUSTAKIL", "VILLA", "ISYERI", "ARSA"}
VALID_ROOM_COUNTS = {"1+0", "1+1", "2+1", "3+1", "4+1", "5+1"}
VALID_HEATING_TYPES = {
    "DOGALGAZ_KOMBI",
    "MERKEZI",
    "YERDEN_ISITMA",
    "KLIMA",
    "SOBA",
}
VALID_STATUSES = {"TASLAK", "AKTIF", "SATILDI", "KIRALANDI", "PASIF"}

STATUS_LABELS = {
    "TASLAK": "Taslak",
    "AKTIF": "Aktif",
    "SATILDI": "Satıldı",
    "KIRALANDI": "Kiralandı",
    "PASIF": "Pasif",
}

LISTING_LABELS = {
    "SATILIK": "Satılık",
    "KIRALIK": "Kiralık",
}

PROPERTY_TYPE_LABELS = {
    "DAIRE": "Daire",
    "MUSTAKIL": "Müstakil Ev",
    "VILLA": "Villa",
    "ISYERI": "İşyeri",
    "ARSA": "Arsa",
}

HEATING_LABELS = {
    "DOGALGAZ_KOMBI": "Doğalgaz Kombi",
    "MERKEZI": "Merkezi Sistem",
    "YERDEN_ISITMA": "Yerden Isıtma",
    "KLIMA": "Klima",
    "SOBA": "Soba",
}

CUSTOMER_TYPE_LABELS = {
    "ALICI": "Alıcı",
    "SATICI": "Satıcı",
    "KIRALAYAN": "Kiralık Mülk Sahibi",
    "KIRACI": "Kiracı",
}


def _format_try_currency(amount: float | int) -> str:
    formatted = f"{int(round(float(amount))):,}".replace(",", ".")
    return f"₺{formatted}"


def serialize_agency_summary(agency: Agency | None) -> dict | None:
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


GALLERY_PHOTO_POOL = [
    "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=900",
    "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=900",
    "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=900",
    "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=900",
    "https://images.unsplash.com/photo-1497366216548-37526070297c?w=900",
    "https://images.unsplash.com/photo-1493809842364-78817add7ffb?w=900",
    "https://images.unsplash.com/photo-1484154218962-a197022b5858?w=900",
    "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=900",
    "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=900",
    "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=900",
    "https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?w=900",
    "https://images.unsplash.com/photo-1600585154526-990dced4db0d?w=900",
]

# Türkiye'de tüm mahalleler için doğrulanmış kara içi koordinatları (Göl/deniz taşmasını önler)
NEIGHBORHOOD_COORDS: dict[str, tuple[float, float]] = {
    "Ayrancı Mah.": (39.9006, 32.8518),
    "Bahçelievler Mah.": (39.9212, 32.8208),
    "Alacaatlı Mah.": (39.8742, 32.6815),
    "İncek Mah.": (39.8185, 32.7082),
    "Söğütözü Mah.": (39.9114, 32.8112),
    "Çukurambar Mah.": (39.9032, 32.8124),
    "Beytepe Mah.": (39.8655, 32.7315),
    "Yıldız Mah.": (39.8832, 32.8685),
    "Turgut Özal Mah.": (39.9835, 32.7280),
    "Göksu Mah.": (39.9852, 32.6345),
    "Etlik Mah.": (39.9690, 32.8380),
    "Akdere Mah.": (39.9145, 32.8930),
    "Suadiye Mah.": (40.9612, 29.0825),
    "Fenerbahçe Mah.": (40.9742, 29.0435),
    "Acıbadem Mah.": (41.0068, 29.0455),
    "Etiler Mah.": (41.0815, 29.0335),
    "Barbaros Mah.": (40.9918, 29.1005),
    "Zekeriyaköy Mah.": (41.1965, 29.0185),
    "Merkez Mah.": (41.0785, 28.9725),
    "Yenişehir Mah.": (40.9225, 29.3095),
    "Bostanlı Mah.": (38.4585, 27.0975),
    "Özkanlar Mah.": (38.4648, 27.2045),
    "Alaçatı Mah.": (38.2845, 26.3775),
    "Şirinyer Mah.": (38.3935, 27.1525),
    "Alsancak Mah.": (38.4352, 27.1438),
    "Hurma Mah.": (36.8548, 30.6025),
    "Fener Mah.": (36.8588, 30.7680),
}

DISTRICT_COORDS: dict[str, tuple[float, float]] = {
    "Çankaya": (39.9035, 32.8597),
    "Gölbaşı": (39.8185, 32.7082),
    "Yenimahalle": (39.9667, 32.8014),
    "Etimesgut": (39.9481, 32.6675),
    "Keçiören": (39.9720, 32.8480),
    "Mamak": (39.9272, 32.9161),
    "Kadıköy": (40.9780, 29.0610),
    "Beşiktaş": (41.0640, 29.0180),
    "Ataşehir": (40.9923, 29.1044),
    "Üsküdar": (41.0228, 29.0356),
    "Sarıyer": (41.1867, 29.0300),
    "Kağıthane": (41.0785, 28.9725),
    "Pendik": (40.9225, 29.3095),
    "Bakırköy": (40.9800, 28.8720),
    "Karşıyaka": (38.4622, 27.1080),
    "Bornova": (38.4622, 27.2164),
    "Buca": (38.3935, 27.1525),
    "Konak": (38.4260, 27.1430),
    "Çeşme": (38.2845, 26.3775),
    "Muratpaşa": (36.8680, 30.7450),
    "Konyaaltı": (36.8680, 30.6180),
}

CITY_COORDS: dict[str, tuple[float, float]] = {
    "Ankara": (39.9208, 32.8541),
    "İstanbul": (41.0082, 28.9784),
    "İzmir": (38.4237, 27.1428),
    "Antalya": (36.8969, 30.7133),
}


DEFAULT_PROPERTY_FEATURES = [
    "Çelik Kapı",
    "Ankastre Mutfak",
    "Balkon",
    "Ebeveyn Banyosu",
    "Parke & Seramik Zemin",
    "Fiber İnternet",
    "Açık & Kapalı Otopark",
    "Asansör",
    "7/24 Güvenlik & Kamera",
    "Isı Yalıtımı (Mantolama)",
]


def _build_property_gallery(prop: Property) -> list[str]:
    import json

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


def _parse_property_features(prop: Property) -> list[str]:
    import json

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


def _resolve_property_coords(prop: Property) -> tuple[float, float]:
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
    owner = (
        (prop.owner_customer or db.get(Customer, prop.owner_customer_id))
        if include_owner
        else None
    )
    agency = prop.agency or db.get(Agency, prop.agency_id)
    gallery = _build_property_gallery(prop)
    features = _parse_property_features(prop)
    lat, lng = _resolve_property_coords(prop)
    building_age = (
        prop.building_age
        if prop.building_age is not None
        else ((prop.id or 1) % 8) + 1
    )
    bathroom_count = (
        prop.bathroom_count
        if prop.bathroom_count is not None
        else (2 if prop.gross_sqm >= 135 else 1)
    )
    is_credit_eligible = (
        bool(prop.is_credit_eligible)
        if prop.is_credit_eligible is not None
        else (prop.listing_type == "SATILIK")
    )
    is_furnished = (
        bool(prop.is_furnished) if prop.is_furnished is not None else False
    )
    deed_status = prop.deed_status or "Kat Mülkiyetli"
    usage_status = prop.usage_status or "Boş / Hemen Teslim"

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
        "is_furnished": is_furnished,
        "deed_status": deed_status,
        "usage_status": usage_status,
        "features": features,
        "advisor_name": prop.advisor_name or "",
        "latitude": lat,
        "longitude": lng,
        "created_at": prop.created_at.isoformat() if prop.created_at else "",
        "owner": (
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
        ),
        "agency": serialize_agency_summary(agency),
    }


def _validate_and_resolve_property(
    payload: PropertyCreateRequest | PropertyUpdateRequest,
    agency_id: int,
    db: Session,
) -> tuple[Customer, str | None, bool, list[str]]:
    agency = db.get(Agency, agency_id)
    if agency is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Emlak işletmesi kaydı bulunamadı.",
        )
    if not agency.is_ttbs_verified or (agency.ttbs_status or "APPROVED") != "APPROVED":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=(
                "Yetki belgeniz 'Onay Bekliyor' durumundadır. "
                "Yönetici manuel onayı tamamlanmadan ilan giremezsiniz."
            ),
        )

    field_errors: dict[str, str] = {}
    prop_status = payload.status.strip().upper()
    is_draft = prop_status == "TASLAK"

    # BR-03: Sahipsiz Ev Olmaz
    owner: Customer | None = None
    if not payload.owner_customer_id or payload.owner_customer_id <= 0:
        field_errors["owner_customer_id"] = (
            "Sahipsiz gayrimenkul kaydedilemez. Lütfen geçerli bir mülk sahibi seçiniz."
        )
    else:
        owner = db.get(Customer, payload.owner_customer_id)
        if owner is None or (
            owner.agency_id is not None and owner.agency_id != agency_id
        ):
            owner = None
            field_errors["owner_customer_id"] = (
                "Sahipsiz gayrimenkul kaydedilemez. Lütfen geçerli bir mülk sahibi seçiniz."
            )
        else:
            raw_owner_types = (
                [t.strip().upper() for t in owner.customer_types.split(",") if t.strip()]
                if owner.customer_types
                else []
            )
            if owner.customer_type:
                raw_owner_types.append(owner.customer_type.strip().upper())
            if not any(t in {"SATICI", "KIRALAYAN"} for t in raw_owner_types):
                field_errors["owner_customer_id"] = (
                    "Seçilen mülk sahibi 'Satıcı' veya 'Kiralık Mülk Sahibi' müşteri tipinde olmalıdır."
                )

    # BR-04 & BR-3.2: İlan Yüklerken Kimlik Doğrulama (Taslakta doğrulanmamışsa saklanabilir, yayına alınamaz)
    candidate_tc = ""
    if payload.owner_tc_identity_no and payload.owner_tc_identity_no.strip():
        candidate_tc = payload.owner_tc_identity_no.strip()
    elif owner is not None and owner.tc_identity_no:
        candidate_tc = owner.tc_identity_no.strip()

    tc_ok, cleaned_tc, _tc_err = validate_tc_identity_no(candidate_tc)
    if not tc_ok and not is_draft:
        field_errors["owner_tc_identity_no"] = (
            "Mülk sahibinin 11 haneli T.C. Kimlik Numarası doğrulanmadan "
            "ilan yayına alınamaz; yalnızca Taslak olarak kaydedilebilir."
        )

    # Teknik alan doğrulamaları (3.7 Ekran Alanları)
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
        field_errors["agent_description"] = (
            f"Emlakçı özel tasviri en az {min_desc} karakter olmalıdır."
        )
    elif len(desc_str) > 2000:
        field_errors["agent_description"] = (
            "Emlakçı özel tasviri en fazla 2000 karakter olabilir."
        )

    # BR-3.3: Fotoğraf kuralları (1-20 adet; Taslakta 0'a izin var ama maks 20)
    cleaned_images: list[str] = []
    if payload.image_url and payload.image_url.strip():
        cleaned_images.append(payload.image_url.strip())
    for u in payload.images or []:
        u_clean = (u or "").strip()
        if u_clean and u_clean not in cleaned_images:
            cleaned_images.append(u_clean)

    if not is_draft and len(cleaned_images) < 1:
        field_errors["images"] = (
            "İlanın yayına alınabilmesi için en az 1 fotoğraf yüklenmelidir."
        )
    elif len(cleaned_images) > 20:
        field_errors["images"] = "Bir ilana en fazla 20 fotoğraf yüklenebilir."

    if field_errors or owner is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "message": next(iter(field_errors.values())),
                "field_errors": field_errors,
            },
        )

    return owner, (cleaned_tc if tc_ok else None), tc_ok, cleaned_images


@router.get("")
def list_properties(
    agency_id: int | None = Query(default=None),
    listing_type: str | None = Query(default=None),
    property_type: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    owner_customer_id: int | None = Query(default=None),
    city: str | None = Query(default=None),
    district: str | None = Query(default=None),
    neighborhood: str | None = Query(default=None),
    min_price: float | None = Query(default=None),
    max_price: float | None = Query(default=None),
    min_sqm: int | None = Query(default=None),
    max_sqm: int | None = Query(default=None),
    room_count: str | None = Query(default=None),
    floor_number: int | None = Query(default=None),
    building_floors: int | None = Query(default=None),
    heating_type: str | None = Query(default=None),
    search: str | None = Query(default=None),
    sort_by: str = Query(default="created_at"),
    sort_dir: str = Query(default="desc"),
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> dict:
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

    counts = {
        "ALL": len(scoped_props),
        "TASLAK": 0,
        "AKTIF": 0,
        "SATILDI": 0,
        "KIRALANDI": 0,
        "PASIF": 0,
    }
    for item in scoped_props:
        if item.status in counts:
            counts[item.status] += 1

    filtered = scoped_props
    if listing_type and listing_type.strip().upper() not in {"", "ALL"}:
        lt = listing_type.strip().upper()
        filtered = [p for p in filtered if p.listing_type == lt]

    if property_type and property_type.strip().upper() not in {"", "ALL"}:
        pt = property_type.strip().upper()
        filtered = [p for p in filtered if p.property_type == pt]

    if (
        is_owner_agent_scope
        and status_filter
        and status_filter.strip().upper() not in {"", "ALL"}
    ):
        st = status_filter.strip().upper()
        filtered = [p for p in filtered if p.status == st]

    if owner_customer_id is not None:
        filtered = [p for p in filtered if p.owner_customer_id == owner_customer_id]

    if city and city.strip():
        city_norm = normalize_tr_search(city.strip())
        filtered = [
            p for p in filtered if city_norm == normalize_tr_search(p.city)
        ]

    if district and district.strip():
        dist_norm = normalize_tr_search(district.strip())
        filtered = [
            p for p in filtered if dist_norm == normalize_tr_search(p.district)
        ]

    if neighborhood and neighborhood.strip():
        nb_norm = normalize_tr_search(neighborhood.strip())
        filtered = [
            p
            for p in filtered
            if nb_norm in normalize_tr_search(p.neighborhood)
            or normalize_tr_search(p.neighborhood) in nb_norm
        ]

    if min_price is not None:
        filtered = [p for p in filtered if float(p.price) >= float(min_price)]

    if max_price is not None:
        filtered = [p for p in filtered if float(p.price) <= float(max_price)]

    if min_sqm is not None:
        filtered = [p for p in filtered if p.gross_sqm >= min_sqm]

    if max_sqm is not None:
        filtered = [p for p in filtered if p.gross_sqm <= max_sqm]

    if room_count and room_count.strip() not in {"", "ALL"}:
        rc = room_count.strip()
        filtered = [p for p in filtered if p.room_count == rc]

    if floor_number is not None:
        filtered = [p for p in filtered if p.floor_number == floor_number]

    if building_floors is not None:
        filtered = [p for p in filtered if p.building_floors == building_floors]

    if heating_type and heating_type.strip().upper() not in {"", "ALL"}:
        ht = heating_type.strip().upper()
        filtered = [p for p in filtered if p.heating_type == ht]

    if search and search.strip():
        q = normalize_tr_search(search.strip())
        matched: list[Property] = []
        for p in filtered:
            can_see_owner = bool(
                current_user
                and current_user.role == "AGENT"
                and current_user.agency_id == p.agency_id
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
            if q in haystack:
                matched.append(p)
        filtered = matched

    reverse = (sort_dir or "desc").strip().lower() == "desc"
    sf = (sort_by or "created_at").strip().lower()
    if sf == "price":
        filtered.sort(key=lambda p: (float(p.price), p.id), reverse=reverse)
    elif sf in {"gross_sqm", "sqm"}:
        filtered.sort(key=lambda p: (p.gross_sqm, p.id), reverse=reverse)
    elif sf == "net_sqm":
        filtered.sort(key=lambda p: (p.net_sqm, p.id), reverse=reverse)
    else:
        filtered.sort(
            key=lambda p: (
                p.created_at.isoformat() if p.created_at else "",
                p.id,
            ),
            reverse=reverse,
        )

    return {
        "properties": [
            serialize_property(
                p,
                db,
                include_owner=bool(
                    current_user
                    and current_user.role == "AGENT"
                    and current_user.agency_id == p.agency_id
                ),
            )
            for p in filtered
        ],
        "counts": counts,
    }


@router.get("/bulk-print-sheet", response_class=HTMLResponse)
def render_bulk_property_print_sheet(
    ids: str = Query(..., description="Virgülle ayrılmış ilan ID listesi, ör. 1,2,3"),
    auto_print: int = Query(default=1),
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> HTMLResponse:
    """
    FR-4.9 / UC-4.4 (1a) / BR-4.4:
    Emlakçının portföyünden seçtiği birden fazla ilanı her biri ayrı A4 sayfada
    olacak şekilde ofis logolu toplu portföy broşürü olarak üretir (mülk sahibi bilgisi yer almaz).
    """
    parsed_ids: list[int] = []
    for token in (ids or "").split(","):
        t = token.strip()
        if t.isdigit():
            val = int(t)
            if val not in parsed_ids:
                parsed_ids.append(val)
    if not parsed_ids:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Broşür oluşturmak için en az bir geçerli ilan seçiniz.",
        )

    raw_props = list(
        db.scalars(select(Property).where(Property.id.in_(parsed_ids[:25]))).all()
    )
    is_agent = bool(
        current_user
        and current_user.role == "AGENT"
        and current_user.agency_id is not None
    )
    props = [
        p
        for p in raw_props
        if p.status == "AKTIF"
        or (is_agent and int(current_user.agency_id) == int(p.agency_id))  # type: ignore[arg-type]
    ]
    if not props:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Seçili ilanlar bulunamadı.",
        )

    e = html.escape
    generated_at = datetime.now().strftime("%d.%m.%Y %H:%M")
    pages_html: list[str] = []

    for idx, prop in enumerate(props):
        agency = prop.agency or db.get(Agency, prop.agency_id)
        gallery = _build_property_gallery(prop)[:4]
        doc_no = f"GIB-BROSUR-{(agency.id if agency else 1):02d}-{prop.id:04d}"
        agency_name = e(agency.name if agency else "Yetki Belgeli Emlak İşletmesi")
        agency_auth = e(agency.authorized_person if agency else "-")
        agency_ttbs = e(agency.ttbs_document_no if agency else "-")
        agency_phone = e(agency.phone if agency else "-")
        agency_mobile = e(agency.mobile_phone or "-") if agency else "-"
        agency_address = e(
            f"{agency.neighborhood or ''} {agency.address} {agency.district or ''} / {agency.city or ''}".strip()
            if agency
            else "-"
        )
        logo_html = (
            f'<img src="{e(agency.logo_url)}" alt="Logo" class="logo" />'
            if agency and agency.logo_url
            else '<div class="logo-placeholder">GİB e-Emlak</div>'
        )
        thumbs_html = "".join(
            f'<img src="{e(u)}" alt="Foto" class="thumb" />' for u in gallery
        )
        listing_label = e(LISTING_LABELS.get(prop.listing_type, prop.listing_type))
        prop_type_label = e(
            PROPERTY_TYPE_LABELS.get(prop.property_type, prop.property_type)
        )
        heating_label = e(HEATING_LABELS.get(prop.heating_type, prop.heating_type))
        price_str = e(_format_try_currency(float(prop.price)))
        break_cls = "page-break" if idx < len(props) - 1 else ""

        pages_html.append(
            f"""
            <div class="sheet {break_cls}">
              <div class="header">
                <div class="agency-box">
                  {logo_html}
                  <div>
                    <h1 class="agency-title">{agency_name}</h1>
                    <div class="meta-line"><strong>Yetkili:</strong> {agency_auth} · <strong>TTBS:</strong> {agency_ttbs}</div>
                    <div class="meta-line"><strong>Tel:</strong> {agency_phone} · <strong>Cep:</strong> {agency_mobile}</div>
                    <div class="meta-line"><strong>Adres:</strong> {agency_address}</div>
                  </div>
                </div>
                <div class="doc-box">
                  <div class="doc-badge">PORTFÖY BROŞÜRÜ ({idx + 1}/{len(props)})</div>
                  <div><strong>Belge:</strong> {e(doc_no)}</div>
                  <div><strong>Tarih:</strong> {e(generated_at)}</div>
                </div>
              </div>
              <div class="title-bar">
                <div>
                  <h2 class="prop-title">{e(prop.title)}</h2>
                  <p class="prop-sub">{listing_label} · {prop_type_label} · {e(prop.neighborhood)}, {e(prop.district)} / {e(prop.city)}</p>
                </div>
                <div class="price-box">{price_str}</div>
              </div>
              <div class="gallery-grid">{thumbs_html}</div>
              <table class="specs">
                <tbody>
                  <tr><th>İlan No</th><td>#{prop.id}</td><th>Oda Sayısı</th><td>{e(prop.room_count)}</td></tr>
                  <tr><th>Brüt / Net m²</th><td>{prop.gross_sqm} / {prop.net_sqm} m²</td><th>Kat</th><td>{prop.floor_number} / {prop.building_floors}</td></tr>
                  <tr><th>Isınma</th><td>{heating_label}</td><th>Konum</th><td>{e(prop.district)} / {e(prop.city)}</td></tr>
                </tbody>
              </table>
              <div class="section">
                <h3>Emlakçı Açıklaması</h3>
                <p>{e(prop.agent_description)}</p>
              </div>
            </div>
            """
        )

    auto_print_script = (
        "<script>window.addEventListener('load', () => { setTimeout(() => window.print(), 300); });</script>"
        if auto_print == 1
        else ""
    )

    html_doc = f"""<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8"/>
    <title>Toplu Portföy Broşürü ({len(props)} İlan)</title>
    <style>
      @page {{ size: A4; margin: 12mm; }}
      * {{ box-sizing: border-box; }}
      body {{ font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif; color:#111827; background:#f3f4f6; margin:0; padding:16px; }}
      .toolbar {{ max-width:210mm; margin:0 auto 12px; display:flex; justify-content:space-between; align-items:center; background:#111827; color:#fff; padding:10px 16px; border-radius:8px; }}
      .toolbar button {{ background:#fff; color:#111827; border:none; padding:8px 14px; border-radius:6px; font-weight:700; cursor:pointer; }}
      .sheet {{ max-width:210mm; margin:0 auto 18px; background:#fff; border:1px solid #d1d5db; border-radius:8px; padding:20px 24px; }}
      .page-break {{ page-break-after: always; }}
      .header {{ display:flex; justify-content:space-between; align-items:flex-start; gap:14px; border-bottom:2px solid #111827; padding-bottom:12px; margin-bottom:14px; }}
      .agency-box {{ display:flex; gap:12px; align-items:center; }}
      .logo {{ width:60px; height:60px; object-fit:cover; border-radius:8px; border:1px solid #d1d5db; }}
      .logo-placeholder {{ width:60px; height:60px; border-radius:8px; background:#111827; color:#fff; display:flex; align-items:center; justify-content:center; font-size:11px; font-weight:700; text-align:center; }}
      .agency-title {{ margin:0 0 3px; font-size:17px; }}
      .meta-line {{ font-size:11.5px; color:#374151; }}
      .doc-box {{ text-align:right; font-size:11.5px; }}
      .doc-badge {{ display:inline-block; background:#e11d48; color:#fff; padding:3px 9px; border-radius:4px; font-weight:700; font-size:10.5px; margin-bottom:5px; }}
      .title-bar {{ display:flex; justify-content:space-between; align-items:center; background:#f9fafb; border:1px solid #e5e7eb; border-radius:6px; padding:10px 14px; margin-bottom:12px; }}
      .prop-title {{ margin:0; font-size:15.5px; }}
      .prop-sub {{ margin:3px 0 0; font-size:12px; color:#4b5563; }}
      .price-box {{ font-size:19px; font-weight:800; color:#e11d48; white-space:nowrap; }}
      .gallery-grid {{ display:grid; grid-template-columns: repeat(2, 1fr); gap:8px; margin-bottom:12px; }}
      .thumb {{ width:100%; height:135px; object-fit:cover; border-radius:6px; border:1px solid #e5e7eb; }}
      table.specs {{ width:100%; border-collapse:collapse; font-size:12px; margin-bottom:12px; }}
      table.specs th, table.specs td {{ border:1px solid #e5e7eb; padding:6px 9px; text-align:left; }}
      table.specs th {{ background:#f9fafb; color:#374151; }}
      .section {{ border:1px solid #e5e7eb; border-radius:6px; padding:10px 12px; }}
      .section h3 {{ margin:0 0 5px; font-size:12.5px; text-transform:uppercase; color:#374151; }}
      .section p {{ margin:0; font-size:12.5px; line-height:1.5; }}
      @media print {{ body {{ background:#fff; padding:0; }} .toolbar {{ display:none; }} .sheet {{ border:none; margin:0; padding:0; max-width:100%; }} }}
    </style>{auto_print_script}</head><body>
    <div class="toolbar"><span><strong>GİB e-Emlak</strong> · Toplu Portföy Broşürü ({len(props)} İlan)</span><button onclick="window.print()">Yazdır / PDF Kaydet</button></div>
    {''.join(pages_html)}
    </body></html>"""
    return HTMLResponse(content=html_doc)


@router.get("/{property_id}/info-sheet")
def get_property_info_sheet_data(
    property_id: int,
    customer_id: int | None = Query(default=None),
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> dict:
    """Yazıcı / PDF Kurumsal Bilgi Fişi verisini tek pakette döner."""
    prop = db.get(Property, property_id)
    if prop is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Bilgi fişi üretilecek gayrimenkul ilanı bulunamadı.",
        )

    can_see_owner = bool(
        current_user
        and current_user.role == "AGENT"
        and current_user.agency_id is not None
        and int(current_user.agency_id) == int(prop.agency_id)
    )
    if prop.status != "AKTIF" and not can_see_owner:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Bilgi fişi üretilecek gayrimenkul ilanı bulunamadı.",
        )
    seeker = _get_authorized_seeker_customer(db, prop, customer_id, can_see_owner)
    now_str = datetime.now(timezone.utc).strftime("%d.%m.%Y %H:%M")

    return {
        "document_no": f"GIB-EMLAK-{prop.agency_id:02d}-{prop.id:04d}",
        "generated_at": now_str,
        "property": serialize_property(prop, db, include_owner=can_see_owner),
        "seeker_customer": (
            {
                "id": seeker.id,
                "full_name": f"{seeker.first_name} {seeker.last_name}".strip(),
                "customer_type": seeker.customer_type,
                "mobile_phone": seeker.mobile_phone,
                "home_phone": seeker.home_phone or "",
                "email": seeker.email or "",
                "tc_identity_masked": mask_tc_identity(seeker.tc_identity_no),
                "notes": seeker.notes or "",
            }
            if seeker
            else None
        ),
    }


@router.get("/{property_id}/print-sheet", response_class=HTMLResponse)
def render_property_print_sheet(
    property_id: int,
    customer_id: int | None = Query(default=None),
    auto_print: int = Query(default=1),
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> HTMLResponse:
    """
    BR-05 (GİB 4. Madde & Altın Senaryo):
    A4 Yazıcı / PDF Bilgi Fişi Çıktısı.
    Üstte Emlak Ofisi Logosu + İşyeri ve TTBS Yetki Belgesi bilgileri,
    ortada Gayrimenkulün tüm teknik özellikleri ve emlakçı özel tasviri,
    altta Talep Eden (Arayan) Müşteri ve Danışman iletişim/imza alanları yer alır.
    """
    prop = db.get(Property, property_id)
    if prop is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Yazdırılacak gayrimenkul ilanı bulunamadı.",
        )

    agency = prop.agency or db.get(Agency, prop.agency_id)
    is_owner_agent = bool(
        current_user
        and current_user.role == "AGENT"
        and current_user.agency_id is not None
        and int(current_user.agency_id) == int(prop.agency_id)
    )
    if prop.status != "AKTIF" and not is_owner_agent:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Yazdırılacak gayrimenkul ilanı bulunamadı.",
        )
    seeker = _get_authorized_seeker_customer(db, prop, customer_id, is_owner_agent)

    doc_no = f"GIB-EMLAK-{(agency.id if agency else 1):02d}-{prop.id:04d}"
    generated_at = datetime.now().strftime("%d.%m.%Y %H:%M")

    e = html.escape
    agency_name = e(agency.name if agency else "Yetki Belgeli Emlak İşletmesi")
    agency_auth = e(agency.authorized_person if agency else "-")
    agency_ttbs = e(agency.ttbs_document_no if agency else "-")
    agency_phone = e(agency.phone if agency else "-")
    agency_mobile = e(agency.mobile_phone or "-") if agency else "-"
    agency_fax = e(agency.fax or "-") if agency else "-"
    agency_tax = (
        e(f"{agency.tax_office or '-'} / {agency.tax_number or '-'}")
        if agency
        else "-"
    )
    agency_address = (
        e(
            f"{agency.neighborhood or ''} {agency.address} "
            f"{agency.district or ''} / {agency.city or ''}".strip()
        )
        if agency
        else "-"
    )
    logo_html = (
        f'<img src="{e(agency.logo_url)}" alt="Logo" class="logo" />'
        if agency and agency.logo_url
        else '<div class="logo-placeholder">GİB e-Emlak</div>'
    )

    gallery_urls = _build_property_gallery(prop)[:4]
    prop_image_html = (
        '<div class="prop-gallery">'
        + "".join(
            f'<img src="{e(u)}" alt="{e(prop.title)}" class="prop-img" />'
            for u in gallery_urls
        )
        + "</div>"
        if gallery_urls
        else ""
    )

    listing_label = e(LISTING_LABELS.get(prop.listing_type, prop.listing_type))
    prop_type_label = e(
        PROPERTY_TYPE_LABELS.get(prop.property_type, prop.property_type)
    )
    heating_label = e(HEATING_LABELS.get(prop.heating_type, prop.heating_type))
    status_label = e(STATUS_LABELS.get(prop.status, prop.status))
    price_str = e(_format_try_currency(float(prop.price)))
    advisor_display = e((prop.advisor_name or "").strip() or (agency.authorized_person if agency else "-"))

    if seeker is not None:
        seeker_name = e(f"{seeker.first_name} {seeker.last_name}".strip())
        seeker_type = e(
            CUSTOMER_TYPE_LABELS.get(seeker.customer_type, seeker.customer_type)
        )
        seeker_mobile = e(seeker.mobile_phone)
        seeker_home = e(seeker.home_phone or "Belirtilmedi")
        seeker_email = e(seeker.email or "Belirtilmedi")
    else:
        seeker_name = "Genel Müşteri Bilgilendirme Fişi"
        seeker_type = "Alıcı / Kiracı Adayı"
        seeker_mobile = "-"
        seeker_home = "-"
        seeker_email = "-"

    auto_print_script = (
        "<script>window.addEventListener('load', () => { setTimeout(() => window.print(), 250); });</script>"
        if auto_print == 1
        else ""
    )

    html_doc = f"""<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8" />
  <title>{e(doc_no)} — Gayrimenkul Bilgi Fişi</title>
  <style>
    @page {{ size: A4; margin: 12mm; }}
    * {{ box-sizing: border-box; }}
    body {{
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      color: #111827;
      background: #f3f4f6;
      margin: 0;
      padding: 16px;
      line-height: 1.45;
    }}
    .toolbar {{
      max-width: 210mm;
      margin: 0 auto 12px auto;
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #111827;
      color: #ffffff;
      padding: 10px 16px;
      border-radius: 8px;
    }}
    .toolbar button {{
      background: #ffffff;
      color: #111827;
      border: none;
      padding: 8px 16px;
      border-radius: 6px;
      font-weight: 600;
      cursor: pointer;
    }}
    .sheet {{
      max-width: 210mm;
      margin: 0 auto;
      background: #ffffff;
      border: 1px solid #d1d5db;
      border-radius: 8px;
      padding: 20px 24px;
    }}
    .header {{
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      border-bottom: 2px solid #111827;
      padding-bottom: 14px;
      margin-bottom: 16px;
    }}
    .agency-box {{
      display: flex;
      gap: 14px;
      align-items: center;
    }}
    .logo {{
      width: 68px;
      height: 68px;
      object-fit: cover;
      border-radius: 8px;
      border: 1px solid #d1d5db;
    }}
    .logo-placeholder {{
      width: 68px;
      height: 68px;
      border-radius: 8px;
      background: #111827;
      color: #ffffff;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 700;
      font-size: 12px;
      text-align: center;
    }}
    .agency-title {{
      margin: 0 0 4px 0;
      font-size: 18px;
      font-weight: 700;
    }}
    .meta-line {{
      margin: 2px 0;
      font-size: 12px;
      color: #374151;
    }}
    .doc-box {{
      text-align: right;
      font-size: 12px;
    }}
    .doc-badge {{
      display: inline-block;
      background: #111827;
      color: #ffffff;
      padding: 4px 10px;
      border-radius: 4px;
      font-weight: 700;
      font-size: 11px;
      margin-bottom: 6px;
    }}
    .title-bar {{
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #f9fafb;
      border: 1px solid #e5e7eb;
      border-radius: 6px;
      padding: 12px 14px;
      margin-bottom: 16px;
    }}
    .prop-title {{
      margin: 0;
      font-size: 16px;
      font-weight: 700;
    }}
    .prop-sub {{
      margin: 3px 0 0 0;
      font-size: 12px;
      color: #4b5563;
    }}
    .price-box {{
      font-size: 20px;
      font-weight: 800;
      color: #111827;
      white-space: nowrap;
    }}
    .main-grid {{
      display: grid;
      grid-template-columns: 1.3fr 1fr;
      gap: 16px;
      margin-bottom: 16px;
    }}
    table.specs {{
      width: 100%;
      border-collapse: collapse;
      font-size: 12.5px;
    }}
    table.specs th, table.specs td {{
      border: 1px solid #e5e7eb;
      padding: 7px 10px;
      text-align: left;
    }}
    table.specs th {{
      background: #f9fafb;
      width: 44%;
      color: #374151;
      font-weight: 600;
    }}
    .prop-gallery {{
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 8px;
    }}
    .prop-img {{
      width: 100%;
      height: 118px;
      object-fit: cover;
      border-radius: 6px;
      border: 1px solid #e5e7eb;
    }}
    .section {{
      border: 1px solid #e5e7eb;
      border-radius: 6px;
      padding: 12px 14px;
      margin-bottom: 14px;
    }}
    .section h3 {{
      margin: 0 0 6px 0;
      font-size: 13px;
      text-transform: uppercase;
      letter-spacing: 0.03em;
      color: #374151;
    }}
    .section p {{
      margin: 0;
      font-size: 13px;
      color: #111827;
    }}
    .parties {{
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px;
      margin-bottom: 16px;
    }}
    .signatures {{
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 24px;
      margin-top: 18px;
      padding-top: 12px;
      border-top: 1px dashed #9ca3af;
      font-size: 12px;
      color: #4b5563;
    }}
    .sig-box {{
      height: 54px;
    }}
    @media print {{
      body {{ background: #ffffff; padding: 0; }}
      .toolbar {{ display: none; }}
      .sheet {{ border: none; padding: 0; max-width: 100%; }}
    }}
  </style>
  {auto_print_script}
</head>
<body>
  <div class="toolbar">
    <span><strong>GİB e-Emlak</strong> · Kurumsal Gayrimenkul Bilgi Fişi ({e(doc_no)})</span>
    <button onclick="window.print()">Yazdır / PDF Olarak Kaydet</button>
  </div>

  <div class="sheet">
    <div class="header">
      <div class="agency-box">
        {logo_html}
        <div>
          <h1 class="agency-title">{agency_name}</h1>
          <div class="meta-line"><strong>Yetkili:</strong> {agency_auth} · <strong>TTBS Yetki Belge No:</strong> {agency_ttbs} (DOĞRULANDI)</div>
          <div class="meta-line"><strong>Tel:</strong> {agency_phone} · <strong>Cep:</strong> {agency_mobile} · <strong>Fax:</strong> {agency_fax}</div>
          <div class="meta-line"><strong>Vergi Dairesi / No:</strong> {agency_tax}</div>
          <div class="meta-line"><strong>İşyeri Adresi:</strong> {agency_address}</div>
        </div>
      </div>
      <div class="doc-box">
        <div class="doc-badge">GAYRİMENKUL BİLGİ FİŞİ</div>
        <div><strong>Belge No:</strong> {e(doc_no)}</div>
        <div><strong>Tarih:</strong> {e(generated_at)}</div>
        <div><strong>İlan Durumu:</strong> {status_label}</div>
      </div>
    </div>

    <div class="title-bar">
      <div>
        <h2 class="prop-title">{e(prop.title)}</h2>
        <p class="prop-sub">{listing_label} · {prop_type_label} · {e(prop.neighborhood)}, {e(prop.district)} / {e(prop.city)}</p>
      </div>
      <div class="price-box">{price_str}</div>
    </div>

    <div class="main-grid">
      <table class="specs">
        <tbody>
          <tr><th>İlan Kayıt No</th><td>#{prop.id}</td></tr>
          <tr><th>İşlem / Emlak Türü</th><td>{listing_label} / {prop_type_label}</td></tr>
          <tr><th>Oda Sayısı</th><td>{e(prop.room_count)}</td></tr>
          <tr><th>Brüt / Net Metrekare</th><td>{prop.gross_sqm} m² Brüt / {prop.net_sqm} m² Net</td></tr>
          <tr><th>Bulunduğu Kat / Bina Katı</th><td>{prop.floor_number}. Kat / {prop.building_floors} Katlı Bina</td></tr>
          <tr><th>Isınma Sistemi</th><td>{heating_label}</td></tr>
          <tr><th>İl / İlçe / Mahalle</th><td>{e(prop.city)} / {e(prop.district)} / {e(prop.neighborhood)}</td></tr>
          <tr><th>Açık Adres</th><td>{e(prop.address_detail)}</td></tr>
        </tbody>
      </table>
      <div>
        {prop_image_html}
      </div>
    </div>

    <div class="section">
      <h3>Emlakçı Özel Tasviri ve Gayrimenkul Notları</h3>
      <p>{e(prop.agent_description)}</p>
    </div>

    <div class="parties">
      <div class="section" style="margin-bottom:0;">
        <h3>Talep Eden (Arayan) Müşteri Bilgileri</h3>
        <p><strong>Adı Soyadı:</strong> {seeker_name}</p>
        <p><strong>Müşteri Kategorisi:</strong> {seeker_type}</p>
        <p><strong>Cep Telefonu:</strong> {seeker_mobile} · <strong>Ev Tel:</strong> {seeker_home}</p>
        <p><strong>E-Posta:</strong> {seeker_email}</p>
      </div>
      <div class="section" style="margin-bottom:0;">
        <h3>Sorumlu Emlak Ofisi ve Danışman</h3>
        <p><strong>İşletme:</strong> {agency_name}</p>
        <p><strong>Sorumlu Danışman:</strong> {advisor_display}</p>
        <p><strong>İletişim:</strong> {agency_phone} · {agency_mobile}</p>
        <p><strong>Adres:</strong> {agency_address}</p>
      </div>
    </div>

    <div class="signatures">
      <div class="sig-box">
        <strong>Gayrimenkul Danışmanı / İşletme Yetkilisi</strong><br />
        {agency_name} — {agency_auth}<br />
        İmza / Kaşe:
      </div>
      <div class="sig-box">
        <strong>Bilgi Fişini Teslim Alan Müşteri</strong><br />
        {seeker_name}<br />
        İmza:
      </div>
    </div>
  </div>
</body>
</html>"""
    return HTMLResponse(content=html_doc)


@router.get("/{property_id}")
def get_property_detail(
    property_id: int,
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> dict:
    prop = db.get(Property, property_id)
    if prop is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Gayrimenkul ilanı bulunamadı.",
        )
    include_owner = bool(
        current_user
        and current_user.role == "AGENT"
        and current_user.agency_id is not None
        and int(current_user.agency_id) == int(prop.agency_id)
    )
    if prop.status != "AKTIF" and not include_owner:
        has_favorited = False
        if current_user and current_user.role == "CUSTOMER":
            fav = db.scalar(
                select(Favorite).where(
                    Favorite.user_id == current_user.id,
                    Favorite.property_id == prop.id,
                )
            )
            has_favorited = fav is not None
        if not has_favorited:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Gayrimenkul ilanı bulunamadı.",
            )
    return {"property": serialize_property(prop, db, include_owner=include_owner)}


@router.post("", status_code=status.HTTP_201_CREATED)
def create_property(
    payload: PropertyCreateRequest,
    current_user: User = Depends(require_agent),
    db: Session = Depends(get_db),
) -> dict:
    assert_agency_access(current_user, payload.agency_id)
    owner, cleaned_tc, tc_verified, cleaned_images = _validate_and_resolve_property(
        payload=payload, agency_id=payload.agency_id, db=db
    )

    if owner.agency_id is None:
        owner.agency_id = payload.agency_id
    if cleaned_tc:
        owner.tc_identity_no = cleaned_tc
        owner.is_tc_verified = True

    import json

    assigned_image = cleaned_images[0] if cleaned_images else None
    cleaned_features = (
        [f.strip() for f in (payload.features or []) if f and f.strip()]
        if payload.features is not None
        else DEFAULT_PROPERTY_FEATURES
    )
    prop_status = payload.status.strip().upper()

    assigned_advisor = (payload.advisor_name or "").strip() or None
    ag_obj = db.get(Agency, payload.agency_id)
    if ag_obj and (current_user.full_name or "").strip() != (ag_obj.authorized_person or "").strip():
        assigned_advisor = current_user.full_name
    elif not assigned_advisor:
        assigned_advisor = current_user.full_name

    new_prop = Property(
        agency_id=payload.agency_id,
        owner_customer_id=owner.id,
        title=payload.title.strip(),
        listing_type=payload.listing_type.strip().upper(),
        property_type=payload.property_type.strip().upper(),
        gross_sqm=payload.gross_sqm,
        net_sqm=payload.net_sqm,
        room_count=payload.room_count.strip(),
        floor_number=payload.floor_number,
        building_floors=payload.building_floors,
        heating_type=payload.heating_type.strip().upper(),
        price=payload.price,
        city=payload.city.strip(),
        district=payload.district.strip(),
        neighborhood=payload.neighborhood.strip(),
        address_detail=payload.address_detail.strip(),
        agent_description=payload.agent_description.strip(),
        status=prop_status,
        is_owner_id_verified=tc_verified,
        image_url=assigned_image,
        images_json=json.dumps(cleaned_images, ensure_ascii=False)
        if cleaned_images
        else None,
        building_age=payload.building_age if payload.building_age is not None else 3,
        bathroom_count=payload.bathroom_count
        if payload.bathroom_count is not None
        else 1,
        is_credit_eligible=bool(payload.is_credit_eligible)
        if payload.is_credit_eligible is not None
        else True,
        is_furnished=bool(payload.is_furnished)
        if payload.is_furnished is not None
        else False,
        deed_status=(payload.deed_status or "Kat Mülkiyetli").strip(),
        usage_status=(payload.usage_status or "Boş / Hemen Teslim").strip(),
        features_json=json.dumps(cleaned_features, ensure_ascii=False),
        advisor_name=assigned_advisor,
        latitude=payload.latitude,
        longitude=payload.longitude,
        status_changed_at=utc_now() if prop_status in {"SATILDI", "KIRALANDI"} else None,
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
    db.commit()
    db.refresh(new_prop)

    msg = (
        "Gayrimenkul ilanı Taslak olarak kaydedildi."
        if prop_status == "TASLAK"
        else "Gayrimenkul ilanı kimlik doğrulaması yapılarak portföye eklendi."
    )
    return {
        "message": msg,
        "property": serialize_property(new_prop, db, include_owner=True),
    }


@router.put("/{property_id}")
def update_property(
    property_id: int,
    payload: PropertyUpdateRequest,
    current_user: User = Depends(require_agent),
    db: Session = Depends(get_db),
) -> dict:
    import json

    prop = db.get(Property, property_id)
    if prop is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Güncellenecek gayrimenkul ilanı bulunamadı.",
        )
    assert_agency_access(current_user, prop.agency_id)

    if payload.agency_id is not None and payload.agency_id != prop.agency_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Bu gayrimenkul ilanı farklı bir emlak işletmesine aittir.",
        )

    owner, cleaned_tc, tc_verified, cleaned_images = _validate_and_resolve_property(
        payload=payload, agency_id=prop.agency_id, db=db
    )

    if owner.agency_id is None:
        owner.agency_id = prop.agency_id
    if cleaned_tc:
        owner.tc_identity_no = cleaned_tc
        owner.is_tc_verified = True

    next_status = payload.status.strip().upper()
    prev_status = prop.status

    prop.owner_customer_id = owner.id
    prop.title = payload.title.strip()
    prop.listing_type = payload.listing_type.strip().upper()
    prop.property_type = payload.property_type.strip().upper()
    prop.gross_sqm = payload.gross_sqm
    prop.net_sqm = payload.net_sqm
    prop.room_count = payload.room_count.strip()
    prop.floor_number = payload.floor_number
    prop.building_floors = payload.building_floors
    prop.heating_type = payload.heating_type.strip().upper()
    prop.price = payload.price
    prop.city = payload.city.strip()
    prop.district = payload.district.strip()
    prop.neighborhood = payload.neighborhood.strip()
    prop.address_detail = payload.address_detail.strip()
    prop.agent_description = payload.agent_description.strip()
    prop.status = next_status
    prop.is_owner_id_verified = tc_verified
    prop.image_url = cleaned_images[0] if cleaned_images else None
    prop.images_json = (
        json.dumps(cleaned_images, ensure_ascii=False) if cleaned_images else None
    )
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
        cleaned_feats = [f.strip() for f in payload.features if f and f.strip()]
        prop.features_json = json.dumps(cleaned_feats, ensure_ascii=False)
    if payload.advisor_name is not None:
        prop.advisor_name = payload.advisor_name.strip() or None
    if payload.latitude is not None and payload.longitude is not None:
        prop.latitude = payload.latitude
        prop.longitude = payload.longitude

    db.commit()
    db.refresh(prop)

    return {
        "message": "Gayrimenkul ilanı başarıyla güncellendi.",
        "property": serialize_property(prop, db, include_owner=True),
    }


@router.patch("/{property_id}/status")
def update_property_status(
    property_id: int,
    payload: PropertyStatusUpdateRequest,
    current_user: User = Depends(require_agent),
    db: Session = Depends(get_db),
) -> dict:
    prop = db.get(Property, property_id)
    if prop is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Durumu güncellenecek gayrimenkul ilanı bulunamadı.",
        )
    assert_agency_access(current_user, prop.agency_id)

    next_status = payload.status.strip().upper()
    if next_status not in VALID_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "message": "Geçersiz ilan durumu seçildi.",
                "field_errors": {"status": "Geçerli bir ilan durumu seçiniz."},
            },
        )

    if prop.listing_type == "SATILIK" and next_status == "KIRALANDI":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Satılık ilan 'Kiralandı' durumuna alınamaz.",
        )
    if prop.listing_type == "KIRALIK" and next_status == "SATILDI":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Kiralık ilan 'Satıldı' durumuna alınamaz.",
        )

    if next_status == "AKTIF":
        if not prop.is_owner_id_verified:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Mülk sahibi kimliği doğrulanmadan taslak ilan yayına alınamaz.",
            )
        if not prop.image_url and not prop.images_json:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="İlanı yayına almak için en az 1 fotoğraf eklemelisiniz.",
            )

    prev_status = prop.status
    prop.status = next_status
    if next_status in {"SATILDI", "KIRALANDI"} and prev_status != next_status:
        prop.status_changed_at = utc_now()
    elif next_status not in {"SATILDI", "KIRALANDI"}:
        prop.status_changed_at = None

    db.commit()
    db.refresh(prop)

    label = STATUS_LABELS.get(next_status, next_status)
    return {
        "message": f"İlan durumu '{label}' olarak güncellendi.",
        "property": serialize_property(prop, db, include_owner=True),
    }


@router.post("/ai-recommend")
def ai_recommend_properties(
    payload: dict,
    db: Session = Depends(get_db),
) -> dict:
    """
    FR-4.4 / FR-4.5 / BR-4.5 / BR-4.6:
    Doğal dil aramasını (10–300 karakter) analiz eder, düzenlenebilir/silinebilir
    kriter etiketleri üretir ve tam eşleşme yoksa 'Benzer İlanlar' bayrağıyla döner.
    """
    import json
    import os
    import re
    import urllib.request

    raw_prompt = str(payload.get("prompt") or "").strip()
    if len(raw_prompt) < 10:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Akıllı arama metni en az 10 karakter olmalıdır (Örn: Çankaya'da 3+1 satılık daire).",
        )
    if len(raw_prompt) > 300:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Akıllı arama metni en fazla 300 karakter olabilir.",
        )

    excluded_keys = {
        str(k).strip() for k in (payload.get("excluded_keys") or []) if str(k).strip()
    }

    active_props = list(
        db.scalars(
            select(Property)
            .where(Property.status == "AKTIF")
            .order_by(Property.id.asc())
        ).all()
    )
    serialized_list = [serialize_property(p, db) for p in active_props]
    prop_by_id = {item["id"]: item for item in serialized_list}

    # Kriter çıkarımı (UI-4.2 silinebilir chip etiketleri için)
    q = normalize_tr_search(raw_prompt)
    extracted_criteria: list[dict[str, str]] = []

    detected_listing_type: str | None = None
    if "listing_type" not in excluded_keys:
        if "kiralik" in q or "kira" in q:
            detected_listing_type = "KIRALIK"
            extracted_criteria.append(
                {"key": "listing_type", "label": "Kiralık", "value": "KIRALIK"}
            )
        elif "satilik" in q or "satin" in q or "yatirim" in q:
            detected_listing_type = "SATILIK"
            extracted_criteria.append(
                {"key": "listing_type", "label": "Satılık", "value": "SATILIK"}
            )

    detected_city: str | None = None
    if "city" not in excluded_keys:
        for city_name in CITY_COORDS.keys():
            if normalize_tr_search(city_name) in q:
                detected_city = city_name
                extracted_criteria.append(
                    {"key": "city", "label": city_name, "value": city_name}
                )
                break

    detected_district: str | None = None
    if "district" not in excluded_keys:
        for dist_name in DISTRICT_COORDS.keys():
            if normalize_tr_search(dist_name) in q:
                detected_district = dist_name
                extracted_criteria.append(
                    {"key": "district", "label": dist_name, "value": dist_name}
                )
                break

    detected_room: str | None = None
    if "room_count" not in excluded_keys:
        for r in ["1+0", "1+1", "2+1", "3+1", "4+1", "5+1"]:
            if r in q:
                detected_room = r
                extracted_criteria.append(
                    {"key": "room_count", "label": r, "value": r}
                )
                break

    detected_max_price: float | None = None
    if "max_price" not in excluded_keys:
        m_milyon = re.search(r"(\d+(?:[.,]\d+)?)\s*milyon", q)
        m_bin = re.search(r"(\d+(?:[.,]\d+)?)\s*bin", q)
        if m_milyon:
            detected_max_price = float(m_milyon.group(1).replace(",", ".")) * 1_000_000
        elif m_bin:
            detected_max_price = float(m_bin.group(1).replace(",", ".")) * 1_000
        if detected_max_price:
            extracted_criteria.append(
                {
                    "key": "max_price",
                    "label": f"≤ {_format_try_currency(detected_max_price)}",
                    "value": str(int(detected_max_price)),
                }
            )

    has_criteria = bool(extracted_criteria)
    guidance_message = (
        None
        if has_criteria
        else "Biraz daha detay verir misiniz? Ör. bölge, bütçe, oda sayısı"
    )

    gemini_key = os.getenv("GEMINI_API_KEY", "").strip()
    if gemini_key and raw_prompt and not excluded_keys:
        try:
            gemini_candidates = serialized_list
            if detected_city:
                city_only = [
                    item
                    for item in serialized_list
                    if normalize_tr_search(item["city"]) == normalize_tr_search(detected_city)
                ]
                if city_only:
                    gemini_candidates = city_only
            catalog_schema = [
                {
                    "id": item["id"],
                    "title": item["title"],
                    "listing_type": item["listing_type"],
                    "property_type": item["property_type"],
                    "price_tl": item["price"],
                    "city": item["city"],
                    "district": item["district"],
                    "neighborhood": item["neighborhood"],
                    "room_count": item["room_count"],
                    "gross_sqm": item["gross_sqm"],
                    "net_sqm": item["net_sqm"],
                    "heating_type": item["heating_type"],
                    "description": item["agent_description"],
                    "image_url": item["image_url"],
                }
                for item in gemini_candidates
            ]
            system_instruction = (
                "Sen bir gayrimenkul yapay zeka uzmanısın. Sana verilen JSON ilan kataloğu "
                "içinden kullanıcının talebine en uygun en fazla 4 ilanı seç ve sadece "
                "JSON dizisi döndür: [{\"id\": int, \"score\": int, \"explanation\": str, \"highlights\": [str]}]"
            )
            req_body = {
                "contents": [
                    {
                        "parts": [
                            {
                                "text": f"{system_instruction}\n\nKullanıcı Talebi: {raw_prompt}\n\nİlan Kataloğu Şeması:\n{json.dumps(catalog_schema, ensure_ascii=False)}"
                            }
                        ]
                    }
                ],
                "generationConfig": {"responseMimeType": "application/json"},
            }
            url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={gemini_key}"
            req = urllib.request.Request(
                url,
                data=json.dumps(req_body).encode("utf-8"),
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=8) as resp:
                resp_data = json.loads(resp.read().decode("utf-8"))
                text_out = resp_data["candidates"][0]["content"]["parts"][0]["text"]
                parsed_recs = json.loads(text_out)
                recommendations = []
                for rec in parsed_recs:
                    pid = int(rec.get("id", 0))
                    if pid in prop_by_id:
                        recommendations.append(
                            {
                                "property": prop_by_id[pid],
                                "score": max(20, min(99, int(rec.get("score", 85)))),
                                "explanation": str(rec.get("explanation") or ""),
                                "highlights": list(rec.get("highlights") or []),
                            }
                        )
                if recommendations:
                    recommendations.sort(key=lambda r: r["score"], reverse=True)
                    return {
                        "engine": "Google Gemini 2.5 Flash (Structured Schema AI)",
                        "extracted_criteria": extracted_criteria,
                        "is_exact_match": has_criteria and recommendations[0]["score"] >= 70,
                        "message": guidance_message,
                        "recommendations": recommendations[:4],
                    }
        except Exception:
            pass

    # Semantik Şema Analiz Motoru
    strict_matches = []
    fallback_matches = []
    for item in serialized_list:
        score = 25
        highlights: list[str] = []
        strict_ok = True
        city_matched = False
        haystack = normalize_tr_search(
            f"{item['title']} {item['agent_description']} {item['city']} {item['district']} {item['neighborhood']} {item['room_count']} {item['property_type']}"
        )

        if detected_listing_type:
            if item["listing_type"] == detected_listing_type:
                score += 24
                highlights.append(
                    "Kiralık Portföy"
                    if detected_listing_type == "KIRALIK"
                    else "Satılık Portföy"
                )
            else:
                score -= 45
                strict_ok = False

        if detected_city:
            if normalize_tr_search(item["city"]) == normalize_tr_search(detected_city):
                score += 30
                city_matched = True
                highlights.append(f"{item['city']} İli")
            else:
                score -= 60
                strict_ok = False

        if detected_district:
            if normalize_tr_search(item["district"]) == normalize_tr_search(
                detected_district
            ):
                score += 24
                highlights.append(f"{item['district']} Bölgesi")
            else:
                score -= 25
                strict_ok = False

        if normalize_tr_search(item["neighborhood"].replace("Mah.", "")) in q:
            score += 18
            highlights.append(item["neighborhood"])

        if detected_room:
            if detected_room in item["room_count"]:
                score += 20
                highlights.append(f"{detected_room} Oda Planı")
            else:
                score -= 20
                strict_ok = False

        if detected_max_price is not None:
            if float(item["price"]) <= detected_max_price:
                score += 18
                highlights.append("Bütçe Sınırına Uygun")
            else:
                score -= 20
                strict_ok = False

        semantic_rules = [
            (["metro", "ulasim", "merkez", "yurume"], "Merkezi Ulaşım & Metro Yakınlığı"),
            (["gunes", "aydinlik", "guney", "ferah"], "Güneş Gören Aydınlık Cephe"),
            (["bahce", "havuz", "villa", "mustakil"], "Özel Bahçe / Havuzlu Yaşam"),
            (["deniz", "manzara", "sahil", "boğaz", "koru"], "Manzara & Sahil Avantajı"),
            (["site", "guvenlik", "otopark"], "Güvenlikli Site & Otopark"),
            (["ofis", "plaza", "isyeri", "kurumsal"], "Kurumsal Plaza & İşyeri"),
        ]
        for terms, tag in semantic_rules:
            if any(t in q for t in terms) and any(t in haystack for t in terms):
                score += 15
                highlights.append(tag)

        tokens = [t for t in q.split() if len(t) >= 3]
        hits = sum(1 for t in tokens if t in haystack)
        score += min(20, hits * 5)

        final_score = max(25, min(98, score))
        if not highlights:
            highlights.append(f"{item['district']} / {item['city']}")
            highlights.append(f"{item['room_count']} · Net {item['net_sqm']} m²")

        explanation = (
            f"{item['city']} {item['district']} ({item['neighborhood']}) bölgesindeki bu "
            f"{LISTING_LABELS.get(item['listing_type'], '')} {PROPERTY_TYPE_LABELS.get(item['property_type'], '')}, "
            f"{', '.join(highlights[:3])} özellikleriyle aramanıza %{final_score} oranında uyum sağlıyor."
        )
        entry = {
            "property": item,
            "score": final_score,
            "explanation": explanation,
            "highlights": highlights[:4],
            "_city_matched": 1 if city_matched else 0,
        }
        if strict_ok and has_criteria:
            strict_matches.append(entry)
        else:
            fallback_matches.append(entry)

    if strict_matches and has_criteria:
        strict_matches.sort(key=lambda x: x["score"], reverse=True)
        chosen = strict_matches[:4]
        is_exact = True
    else:
        fallback_matches.sort(key=lambda x: (x["_city_matched"], x["score"]), reverse=True)
        chosen = fallback_matches[:4]
        is_exact = False

    for entry in chosen:
        entry.pop("_city_matched", None)

    return {
        "engine": "GİB e-Emlak Semantik Şema & Görsel Analiz Motoru",
        "extracted_criteria": extracted_criteria,
        "is_exact_match": is_exact,
        "message": guidance_message,
        "recommendations": chosen,
    }


from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import HTMLResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.constants.property_constants import STATUS_LABELS
from app.core.database import get_db, utc_now
from app.core.security import assert_agency_access, get_optional_user, require_agent
from app.models import Favorite, Property, User
from app.schemas.property import (
    PropertyCreateRequest,
    PropertyStatusUpdateRequest,
    PropertyUpdateRequest,
)
from app.services.property_ai_service import recommend_properties
from app.services.property_print_service import (
    build_bulk_print_sheet_html,
    build_property_info_sheet_data,
    build_single_print_sheet_html,
)
from app.services.property_serializer import (
    query_and_serialize_properties,
    serialize_property,
)
from app.services.property_validator import (
    apply_property_update_fields,
    build_new_property_record,
    sync_owner_verification,
    validate_and_resolve_property,
    validate_property_status_transition,
)

__all__ = ["router", "serialize_property"]

router = APIRouter(
    prefix="/api/properties",
    tags=["Portföy, Detaylı Arama & Yazıcı Çıktısı"],
)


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
    return query_and_serialize_properties(
        agency_id=agency_id,
        filters={
            "listing_type": listing_type,
            "property_type": property_type,
            "status": status_filter,
            "owner_customer_id": owner_customer_id,
            "city": city,
            "district": district,
            "neighborhood": neighborhood,
            "min_price": min_price,
            "max_price": max_price,
            "min_sqm": min_sqm,
            "max_sqm": max_sqm,
            "room_count": room_count,
            "floor_number": floor_number,
            "building_floors": building_floors,
            "heating_type": heating_type,
            "search": search,
        },
        sort_by=sort_by,
        sort_dir=sort_dir,
        current_user=current_user,
        db=db,
    )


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
    return HTMLResponse(content=build_bulk_print_sheet_html(ids, auto_print, current_user, db))


@router.get("/{property_id}/info-sheet")
def get_property_info_sheet_data(
    property_id: int,
    customer_id: int | None = Query(default=None),
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> dict:
    """Yazıcı / PDF Kurumsal Bilgi Fişi verisini tek pakette döner."""
    return build_property_info_sheet_data(property_id, customer_id, current_user, db)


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
    html_doc = build_single_print_sheet_html(
        property_id, customer_id, auto_print, current_user, db
    )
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
    owner, cleaned_tc, tc_verified, cleaned_images = validate_and_resolve_property(
        payload=payload, agency_id=payload.agency_id, db=db
    )
    sync_owner_verification(owner, payload.agency_id, cleaned_tc)

    new_prop = build_new_property_record(
        payload=payload,
        owner=owner,
        tc_verified=tc_verified,
        cleaned_images=cleaned_images,
        current_user=current_user,
        db=db,
    )
    db.commit()
    db.refresh(new_prop)

    prop_status = payload.status.strip().upper()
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

    owner, cleaned_tc, tc_verified, cleaned_images = validate_and_resolve_property(
        payload=payload, agency_id=prop.agency_id, db=db
    )
    sync_owner_verification(owner, prop.agency_id, cleaned_tc)
    apply_property_update_fields(
        prop=prop,
        payload=payload,
        owner=owner,
        tc_verified=tc_verified,
        cleaned_images=cleaned_images,
    )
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
    validate_property_status_transition(prop, next_status)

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
    return recommend_properties(payload, db)

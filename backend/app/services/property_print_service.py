from datetime import datetime, timezone
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.validators import mask_tc_identity
from app.models import Agency, Appointment, Customer, Property, User
from app.services.property_print_templates import (
    render_bulk_document_html,
    render_bulk_page_html,
    render_single_document_html,
)
from app.services.property_serializer import serialize_property


def get_authorized_seeker_customer(
    db: Session,
    prop: Property,
    customer_id: int | None,
    is_owner_agent: bool,
) -> Customer | None:
    """Bilgi fişine eklenecek talep eden müşterinin ajans erişim yetkisini doğrular."""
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


def _is_property_owner_agent(current_user: User | None, prop: Property) -> bool:
    return bool(
        current_user
        and current_user.role == "AGENT"
        and current_user.agency_id is not None
        and int(current_user.agency_id) == int(prop.agency_id)
    )


def build_bulk_print_sheet_html(
    ids: str,
    auto_print: int,
    current_user: User | None,
    db: Session,
) -> str:
    """Seçili ilanlar için her biri ayrı A4 sayfada toplu portföy broşürü HTML üretir."""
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

    generated_at = datetime.now().strftime("%d.%m.%Y %H:%M")
    pages_html = [
        render_bulk_page_html(
            prop,
            prop.agency or db.get(Agency, prop.agency_id),
            idx,
            len(props),
            generated_at,
        )
        for idx, prop in enumerate(props)
    ]
    return render_bulk_document_html(pages_html, len(props), auto_print)


def build_property_info_sheet_data(
    property_id: int,
    customer_id: int | None,
    current_user: User | None,
    db: Session,
) -> dict:
    """Yazıcı / PDF Kurumsal Bilgi Fişi verisini JSON sözlüğü olarak hazırlar."""
    prop = db.get(Property, property_id)
    if prop is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Bilgi fişi üretilecek gayrimenkul ilanı bulunamadı.",
        )

    can_see_owner = _is_property_owner_agent(current_user, prop)
    if prop.status != "AKTIF" and not can_see_owner:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Bilgi fişi üretilecek gayrimenkul ilanı bulunamadı.",
        )
    seeker = get_authorized_seeker_customer(db, prop, customer_id, can_see_owner)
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


def build_single_print_sheet_html(
    property_id: int,
    customer_id: int | None,
    auto_print: int,
    current_user: User | None,
    db: Session,
) -> str:
    """Tekil gayrimenkul bilgi fişi A4 yazdırma HTML belgesini üretir."""
    prop = db.get(Property, property_id)
    if prop is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Yazdırılacak gayrimenkul ilanı bulunamadı.",
        )

    agency = prop.agency or db.get(Agency, prop.agency_id)
    is_owner_agent = _is_property_owner_agent(current_user, prop)
    if prop.status != "AKTIF" and not is_owner_agent:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Yazdırılacak gayrimenkul ilanı bulunamadı.",
        )
    seeker = get_authorized_seeker_customer(db, prop, customer_id, is_owner_agent)

    doc_no = f"GIB-EMLAK-{(agency.id if agency else 1):02d}-{prop.id:04d}"
    generated_at = datetime.now().strftime("%d.%m.%Y %H:%M")
    return render_single_document_html(
        prop, agency, seeker, doc_no, generated_at, auto_print
    )

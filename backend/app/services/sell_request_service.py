from fastapi import HTTPException, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.core.mailer import send_email_message
from app.core.security import assert_agency_access
from app.core.validators import (
    DIGIT_RE,
    EMAIL_RE,
    normalize_and_validate_phone,
    validate_tc_identity_no,
)
from app.models import Agency, ChatMessage, ChatThread, Customer, User
from app.schemas.agency import AgencySellRequestCreate
from app.services.agency_serializer import serialize_sell_request

VALID_SELL_LISTING_TYPES = {"SATILIK", "KIRALIK"}
VALID_SELL_PROPERTY_TYPES = {"DAIRE", "MUSTAKIL", "VILLA", "ISYERI", "ARSA"}


def _get_sell_request_entities(
    agency_id: int, customer_id: int, current_user: User, db: Session
) -> tuple[Agency, Customer]:
    assert_agency_access(current_user, agency_id)
    agency = db.get(Agency, agency_id)
    if agency is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Emlak işletmesi kaydı bulunamadı.",
        )
    cust = db.get(Customer, customer_id)
    if (
        cust is None
        or cust.agency_id != agency_id
        or cust.customer_type not in {"SATICI", "KIRALAYAN"}
    ):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Satış/kiralama başvurusu bulunamadı.",
        )
    return agency, cust


def _send_sell_request_email_safe(
    to_email: str | None, subject: str, html_body: str, text_body: str
) -> None:
    if not to_email:
        return
    try:
        send_email_message(
            to_email=to_email,
            subject=subject,
            html_body=html_body,
            text_body=text_body,
        )
    except Exception:
        pass


def list_agency_sell_requests_service(
    agency_id: int,
    customer_id: int | None,
    current_user: User,
    db: Session,
) -> dict:
    if agency_id == 0 and customer_id is not None:
        if current_user.role != "CUSTOMER" or int(current_user.customer_id or 0) != int(customer_id):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Yalnızca kendi satış başvurularınızı görüntüleyebilirsiniz.",
            )
        base_cust = db.get(Customer, customer_id)
        if base_cust is None:
            return {"sell_requests": []}
        match_filters = [Customer.id == base_cust.id]
        if base_cust.tc_identity_no:
            match_filters.append(Customer.tc_identity_no == base_cust.tc_identity_no)
        if base_cust.mobile_phone:
            match_filters.append(Customer.mobile_phone == base_cust.mobile_phone)
        if base_cust.email:
            match_filters.append(Customer.email == base_cust.email)
        customers = db.scalars(
            select(Customer)
            .where(
                Customer.customer_type.in_(["SATICI", "KIRALAYAN"]),
                or_(*match_filters),
            )
            .order_by(Customer.created_at.desc(), Customer.id.desc())
        ).all()
        agencies_map = {a.id: a for a in db.scalars(select(Agency)).all()}
        return {
            "sell_requests": [
                serialize_sell_request(
                    c,
                    agencies_map.get(c.agency_id)
                    or Agency(
                        id=c.agency_id or 1,
                        name="Emlak Ofisi",
                        authorized_person="",
                        phone="",
                        mobile_phone="",
                        address="",
                        city="",
                        district="",
                        neighborhood="",
                        tax_office="",
                        tax_number="",
                        ttbs_document_no="",
                    ),
                )
                for c in customers
            ]
        }

    agency = db.get(Agency, agency_id)
    if agency is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Emlak işletmesi kaydı bulunamadı.",
        )
    assert_agency_access(current_user, agency_id)

    customers = db.scalars(
        select(Customer)
        .where(
            Customer.agency_id == agency_id,
            Customer.customer_type.in_(["SATICI", "KIRALAYAN"]),
        )
        .order_by(Customer.created_at.desc(), Customer.id.desc())
    ).all()
    return {"sell_requests": [serialize_sell_request(c, agency) for c in customers]}


def create_agency_sell_request_service(
    agency_id: int, payload: AgencySellRequestCreate, db: Session
) -> dict:
    agency = db.get(Agency, agency_id)
    if agency is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Başvuru yapılacak emlak işletmesi bulunamadı.",
        )

    field_errors: dict[str, str] = {}
    first_name = (payload.owner_first_name or "").strip()
    if len(first_name) < 2:
        field_errors["owner_first_name"] = "Ad alanı en az 2 karakter olmalıdır."
    elif DIGIT_RE.search(first_name):
        field_errors["owner_first_name"] = "Ad alanı rakam içeremez."

    last_name = (payload.owner_last_name or "").strip()
    if len(last_name) < 2:
        field_errors["owner_last_name"] = "Soyad alanı en az 2 karakter olmalıdır."
    elif DIGIT_RE.search(last_name):
        field_errors["owner_last_name"] = "Soyad alanı rakam içeremez."

    mob_ok, formatted_mobile, mob_err = normalize_and_validate_phone(
        payload.mobile_phone, is_mobile=True
    )
    if not mob_ok:
        field_errors["mobile_phone"] = mob_err

    cleaned_email: str | None = None
    if payload.email and payload.email.strip():
        candidate_email = payload.email.strip().lower()
        if not EMAIL_RE.match(candidate_email):
            field_errors["email"] = "Lütfen geçerli bir e-posta adresi giriniz."
        else:
            cleaned_email = candidate_email

    cleaned_tc: str | None = None
    is_tc_verified = False
    if not payload.tc_identity_no or not payload.tc_identity_no.strip():
        field_errors["tc_identity_no"] = (
            "Mülk satış / kiralama başvurusu için 11 haneli T.C. Kimlik Numarası zorunludur."
        )
    else:
        tc_ok, normalized_tc, tc_err = validate_tc_identity_no(payload.tc_identity_no)
        if not tc_ok:
            field_errors["tc_identity_no"] = tc_err
        else:
            cleaned_tc = normalized_tc
            is_tc_verified = True

    listing_type = (payload.listing_type or "").strip().upper()
    if listing_type not in VALID_SELL_LISTING_TYPES:
        field_errors["listing_type"] = "Geçerli bir işlem türü seçiniz (Satılık veya Kiralık)."

    property_type = (payload.property_type or "").strip().upper()
    if property_type not in VALID_SELL_PROPERTY_TYPES:
        field_errors["property_type"] = "Geçerli bir emlak türü seçiniz."

    if payload.gross_sqm <= 0:
        field_errors["gross_sqm"] = "Brüt m² 0'dan büyük olmalıdır."
    if payload.expected_price <= 0:
        field_errors["expected_price"] = "Beklenen fiyat 0 TL'den büyük olmalıdır."

    city = (payload.city or "").strip()
    district = (payload.district or "").strip()
    neighborhood = (payload.neighborhood or "").strip()
    if not city:
        field_errors["city"] = "Lütfen il seçiniz."
    if not district:
        field_errors["district"] = "Lütfen ilçe seçiniz."
    if not neighborhood:
        field_errors["neighborhood"] = "Lütfen mahalle seçiniz."

    if field_errors:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "message": next(iter(field_errors.values())),
                "field_errors": field_errors,
            },
        )

    room_count = (payload.room_count or "3+1").strip() or "3+1"
    customer_type = "SATICI" if listing_type == "SATILIK" else "KIRALAYAN"
    note_desc = (
        payload.property_notes.strip()
        if payload.property_notes and payload.property_notes.strip()
        else "-"
    )
    if payload.address_detail and payload.address_detail.strip():
        note_desc = f"{note_desc} (Adres: {payload.address_detail.strip()})"

    notes = (
        f"[EV SATIŞ/KİRALAMA BAŞVURUSU] {listing_type} {property_type} | "
        f"{room_count} | {payload.gross_sqm} m² | "
        f"Beklenen Fiyat: ₺{int(payload.expected_price):,} | "
        f"Konum: {neighborhood}, {district}/{city} | "
        f"Açıklama: {note_desc}"
    )

    customer = Customer(
        agency_id=agency.id,
        first_name=first_name,
        last_name=last_name,
        mobile_phone=formatted_mobile,
        email=cleaned_email,
        tc_identity_no=cleaned_tc,
        is_tc_verified=is_tc_verified,
        customer_type=customer_type,
        source="SELF_KAYIT",
        notes=notes,
        sell_request_status="PENDING",
    )
    db.add(customer)
    db.commit()
    db.refresh(customer)
    return {
        "message": "Gayrimenkul satış/kiralama başvurunuz yetki belgeli emlak işletmesine iletildi. Ofis onayladığında bilgilendirileceksiniz.",
        "sell_request": serialize_sell_request(customer, agency),
    }


def approve_sell_request_service(
    agency_id: int, customer_id: int, current_user: User, db: Session
) -> dict:
    """Emlakçı müşterinin satış/kiralama başvurusunu kabul eder ve sohbet odasını açar."""
    agency, cust = _get_sell_request_entities(agency_id, customer_id, current_user, db)
    if cust.sell_request_status == "REJECTED":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Daha önce reddedilen başvuru onaylanamaz.",
        )

    cust.sell_request_status = "APPROVED"
    cust.sell_request_rejection_reason = None

    existing_thread = db.scalar(
        select(ChatThread).where(
            ChatThread.agency_id == agency.id,
            ChatThread.customer_id == cust.id,
            ChatThread.thread_type == "SELL_INQUIRY",
        )
    )
    if existing_thread is None:
        serialized = serialize_sell_request(cust, agency)
        seller_thread = ChatThread(
            agency_id=agency.id,
            customer_id=cust.id,
            property_id=cust.sell_request_property_id,
            advisor_name=agency.authorized_person,
            thread_type="SELL_INQUIRY",
            subject=f"{serialized['listing_type']} {serialized['property_type']} Başvurusu ({serialized['district']}/{serialized['city']})",
        )
        db.add(seller_thread)
        db.flush()
        db.add(
            ChatMessage(
                thread_id=seller_thread.id,
                sender_role="AGENT",
                sender_name=current_user.full_name or agency.authorized_person,
                content=(
                    f"Merhaba {cust.first_name} {cust.last_name}, {serialized['district']}/{serialized['city']} bölgesindeki "
                    f"taşınmaz başvurunuz ofisimiz tarafından onaylandı. İlan hazırlığı ve detaylar için buradan bizimle iletişime geçebilirsiniz."
                ),
            )
        )

    db.commit()
    db.refresh(cust)

    _send_sell_request_email_safe(
        cust.email,
        subject=f"{agency.name} — Satış/Kiralama Başvurunuz Onaylandı",
        html_body=(
            f"<p>Merhaba <strong>{cust.first_name} {cust.last_name}</strong>,</p>"
            f"<p><strong>{agency.name}</strong> ofisine yaptığınız <strong>BASVURU-{agency.id:02d}-{cust.id:04d}</strong> "
            f"numaralı başvurunuz onaylanmıştır. Danışmanınızla uygulama içi mesajlar üzerinden doğrudan görüşebilirsiniz.</p>"
        ),
        text_body=(
            f"Merhaba {cust.first_name} {cust.last_name}, {agency.name} ofisine yaptığınız "
            f"BASVURU-{agency.id:02d}-{cust.id:04d} numaralı başvurunuz onaylanmıştır."
        ),
    )

    return {
        "message": "Başvuru onaylandı ve satıcı ile sohbet kanalı açıldı.",
        "sell_request": serialize_sell_request(cust, agency),
    }


def reject_sell_request_service(
    agency_id: int,
    customer_id: int,
    payload: dict | None,
    current_user: User,
    db: Session,
) -> dict:
    """Emlakçı müşterinin satış/kiralama başvurusunu reddeder."""
    agency, cust = _get_sell_request_entities(agency_id, customer_id, current_user, db)
    if cust.sell_request_status == "APPROVED" or cust.sell_request_property_id is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Onaylanmış veya ilana dönüştürülmüş başvuru reddedilemez.",
        )

    reason = str((payload or {}).get("reason") or "").strip() or (
        "Ofisimiz şu an bu portföy için hizmet verememektedir."
    )
    cust.sell_request_status = "REJECTED"
    cust.sell_request_rejection_reason = reason
    db.commit()
    db.refresh(cust)

    _send_sell_request_email_safe(
        cust.email,
        subject=f"{agency.name} — Satış/Kiralama Başvurunuz Hakkında",
        html_body=(
            f"<p>Merhaba <strong>{cust.first_name} {cust.last_name}</strong>,</p>"
            f"<p><strong>BASVURU-{agency.id:02d}-{cust.id:04d}</strong> numaralı başvurunuz şu aşamada kabul edilememiştir.</p>"
            f"<p><strong>Not:</strong> {reason}</p>"
        ),
        text_body=(
            f"Merhaba {cust.first_name} {cust.last_name}, BASVURU-{agency.id:02d}-{cust.id:04d} "
            f"numaralı başvurunuz şu aşamada kabul edilememiştir. Not: {reason}"
        ),
    )

    return {
        "message": "Başvuru reddedildi ve müşteriye bilgilendirme kaydedildi.",
        "sell_request": serialize_sell_request(cust, agency),
    }

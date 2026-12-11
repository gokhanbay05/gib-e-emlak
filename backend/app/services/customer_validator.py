import json
import re
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.validators import (
    DIGIT_RE,
    EMAIL_RE,
    normalize_and_validate_phone,
    validate_tc_identity_no,
)
from app.models import Agency, Appointment, Customer, User
from app.schemas.customer import CustomerDemandSchema
from app.services.customer_serializer import VALID_CUSTOMER_TYPES


def validate_customer_fields(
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
    """Müşteri alanlarını, T.C. kimlik gerekliliğini ve ajans içi telefon tekilliğini doğrular."""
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
            "En az bir geçerli müşteri tipi seçiniz "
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
            "Satıcı ve Kiralık Mülk Sahibi müşteri tipleri için "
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
                            f"Bu cep telefonu numarası ofisinizde "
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


def assert_customer_access(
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
            detail="Bu işlem yalnızca müşterinin kayıtlı olduğu emlak işletmesi tarafından yapılabilir.",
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

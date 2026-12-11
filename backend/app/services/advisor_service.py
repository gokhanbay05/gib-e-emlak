import re
from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.security import assert_agency_access
from app.core.validators import (
    EMAIL_RE,
    hash_password,
    normalize_and_validate_phone,
    validate_password_strength,
)
from app.models import Agency, Appointment, ChatThread, Property, User
from app.schemas.agency import AgencyUpdateRequest
from app.services.agency_serializer import serialize_agency, serialize_agency_advisors


def _get_agency_with_access(
    agency_id: int, current_user: User, db: Session, not_found_msg: str
) -> Agency:
    assert_agency_access(current_user, agency_id)
    agency = db.get(Agency, agency_id)
    if agency is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=not_found_msg)
    return agency


def update_agency_profile_service(
    agency_id: int,
    payload: AgencyUpdateRequest,
    current_user: User,
    db: Session,
) -> dict:
    agency = _get_agency_with_access(
        agency_id, current_user, db, "Güncellenecek emlak işletmesi bulunamadı."
    )

    field_errors: dict[str, str] = {}
    if len(payload.name.strip()) < 3:
        field_errors["name"] = "İşletme adı en az 3 karakter olmalıdır."
    elif len(payload.name.strip()) > 100:
        field_errors["name"] = "İşletme adı en fazla 100 karakter olabilir."
    if len(payload.authorized_person.strip()) < 3:
        field_errors["authorized_person"] = "Yetkili kişi en az 3 karakter olmalıdır."
    elif len(payload.authorized_person.strip()) > 100:
        field_errors["authorized_person"] = "Yetkili kişi en fazla 100 karakter olabilir."
    if not payload.city.strip():
        field_errors["city"] = "Lütfen il seçiniz."
    if not payload.district.strip():
        field_errors["district"] = "Lütfen ilçe seçiniz."
    if not payload.neighborhood.strip():
        field_errors["neighborhood"] = "Lütfen mahalle seçiniz."
    if len(payload.address.strip()) < 5:
        field_errors["address"] = "Açık adres en az 5 karakter olmalıdır."
    elif len(payload.address.strip()) > 300:
        field_errors["address"] = "Açık adres en fazla 300 karakter olabilir."
    if payload.description and len(payload.description.strip()) > 500:
        field_errors["description"] = "Kurumsal tanıtım metni en fazla 500 karakter olabilir."

    phone_ok, formatted_phone, phone_err = normalize_and_validate_phone(
        payload.phone, is_mobile=False
    )
    if not phone_ok:
        field_errors["phone"] = phone_err

    formatted_mobile = ""
    if payload.mobile_phone and payload.mobile_phone.strip():
        mob_ok, formatted_mobile, mob_err = normalize_and_validate_phone(
            payload.mobile_phone, is_mobile=True
        )
        if not mob_ok:
            field_errors["mobile_phone"] = mob_err

    formatted_fax = ""
    if payload.fax and payload.fax.strip():
        fax_ok, formatted_fax, fax_err = normalize_and_validate_phone(
            payload.fax, is_mobile=False
        )
        if not fax_ok:
            field_errors["fax"] = f"Fax numarası geçersiz: {fax_err}"

    cleaned_tax_no = ""
    if payload.tax_number and payload.tax_number.strip():
        cleaned_tax_no = re.sub(r"\D", "", payload.tax_number)
        if len(cleaned_tax_no) not in {10, 11}:
            field_errors["tax_number"] = "Vergi No 10 veya 11 haneli olmalıdır."

    if field_errors:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "message": next(iter(field_errors.values())),
                "field_errors": field_errors,
            },
        )

    agency.name = payload.name.strip()
    agency.authorized_person = payload.authorized_person.strip()
    agency.city = payload.city.strip()
    agency.district = payload.district.strip()
    agency.neighborhood = payload.neighborhood.strip()
    agency.address = payload.address.strip()
    agency.phone = formatted_phone
    agency.mobile_phone = formatted_mobile or None
    agency.fax = formatted_fax or None
    agency.tax_office = payload.tax_office.strip() if payload.tax_office else None
    agency.tax_number = cleaned_tax_no or None
    if payload.logo_url and payload.logo_url.strip():
        agency.logo_url = payload.logo_url.strip()
    agency.description = payload.description.strip() if payload.description else None

    db.commit()
    db.refresh(agency)
    return {
        "message": "İşyeri bilgileri başarıyla güncellendi.",
        "agency": serialize_agency(agency, db),
    }


def create_agency_advisor_service(
    agency_id: int,
    payload: dict,
    current_user: User,
    db: Session,
) -> dict:
    agency = _get_agency_with_access(
        agency_id, current_user, db, "Emlak işletmesi bulunamadı."
    )

    full_name = str(payload.get("full_name") or "").strip()
    phone = str(payload.get("phone") or "").strip()
    email = str(payload.get("email") or "").strip().lower()
    password = str(payload.get("password") or "")

    if len(full_name) < 3:
        raise HTTPException(status_code=400, detail="Ad soyad en az 3 karakter olmalıdır.")
    if not EMAIL_RE.match(email):
        raise HTTPException(status_code=400, detail="Geçerli bir e-posta adresi giriniz.")
    pwd_ok, pwd_err = validate_password_strength(password)
    if not pwd_ok:
        raise HTTPException(status_code=400, detail=pwd_err)

    formatted_phone = agency.phone
    if phone:
        phone_ok, normalized_phone, phone_err = normalize_and_validate_phone(
            phone, is_mobile=True
        )
        if not phone_ok:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"message": phone_err, "field_errors": {"phone": phone_err}},
            )
        formatted_phone = normalized_phone

    existing_user = db.scalar(select(User).where(func.lower(User.email) == email))
    if existing_user is not None:
        raise HTTPException(status_code=409, detail="Bu e-posta adresi zaten sistemde kayıtlı.")

    new_user = User(
        full_name=full_name,
        email=email,
        phone=formatted_phone,
        password_hash=hash_password(password),
        role="AGENT",
        agency_id=agency_id,
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    return {
        "message": "Danışman hesabı oluşturuldu. E-posta ve şifresiyle sisteme giriş yapabilir.",
        "user": {
            "id": new_user.id,
            "full_name": new_user.full_name,
            "email": new_user.email,
            "phone": new_user.phone,
            "agency_id": new_user.agency_id,
        },
        "advisors": serialize_agency_advisors(agency, db),
    }


def delete_agency_advisor_service(
    agency_id: int,
    advisor_user_id: int,
    current_user: User,
    db: Session,
) -> dict:
    """Ofis yöneticisi kurucu dışındaki danışman hesabını siler; mevcut ilan/randevuları kurucuya devreder."""
    agency = _get_agency_with_access(
        agency_id, current_user, db, "Emlak işletmesi bulunamadı."
    )

    if (current_user.full_name or "").strip().lower() != (agency.authorized_person or "").strip().lower():
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Danışman silme işlemi yalnızca ofis yetkilisi tarafından yapılabilir.",
        )

    target = db.get(User, advisor_user_id)
    if target is None or target.agency_id != agency_id or target.role != "AGENT":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Silinecek danışman kaydı ofisinizde bulunamadı.",
        )

    if int(target.id) == int(current_user.id) or (
        (target.full_name or "").strip().lower() == (agency.authorized_person or "").strip().lower()
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ofis kurucu yetkilisi silinemez.",
        )

    target_name = target.full_name
    fallback_name = agency.authorized_person

    for model in (Property, Appointment, ChatThread):
        for record in db.scalars(
            select(model).where(model.agency_id == agency_id, model.advisor_name == target_name)
        ).all():
            record.advisor_name = fallback_name

    db.delete(target)
    db.commit()

    return {
        "message": f"{target_name} danışman kaydı silindi.",
        "advisors": serialize_agency_advisors(agency, db),
    }


def update_agency_working_hours_service(
    agency_id: int,
    payload: dict,
    current_user: User,
    db: Session,
) -> dict:
    """Emlak ofisinin mesai saatlerini ve çalışma günlerini günceller."""
    agency = _get_agency_with_access(
        agency_id, current_user, db, "Emlak işletmesi bulunamadı."
    )

    start_hour = int(payload.get("start_hour", 9))
    end_hour = int(payload.get("end_hour", 18))
    if end_hour <= start_hour:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Mesai bitiş saati başlangıç saatinden büyük olmalıdır.",
        )

    raw_break_start = payload.get("break_start_hour")
    raw_break_end = payload.get("break_end_hour")
    break_start: int | None = None
    break_end: int | None = None
    if raw_break_start not in (None, "") and raw_break_end not in (None, ""):
        break_start = int(raw_break_start)
        break_end = int(raw_break_end)
        if break_start < start_hour or break_end > end_hour or break_end <= break_start:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Mola saatleri mesai saatleri içinde olmalı ve bitiş saati başlangıçtan büyük olmalıdır.",
            )

    raw_days = payload.get("working_days") or []
    if isinstance(raw_days, list) and len(raw_days) > 0:
        days_csv = ",".join(str(d).strip() for d in raw_days if str(d).strip())
    else:
        days_csv = "Pzt,Sal,Çar,Per,Cum"

    agency.work_start_hour = start_hour
    agency.work_end_hour = end_hour
    agency.break_start_hour = break_start
    agency.break_end_hour = break_end
    agency.working_days = days_csv
    db.commit()
    db.refresh(agency)

    return {
        "message": f"Mesai saatleri ({start_hour:02d}:00 - {end_hour:02d}:00) ve çalışma günleri güncellendi.",
        "working_hours": {
            "start_hour": agency.work_start_hour,
            "end_hour": agency.work_end_hour,
            "break_start_hour": agency.break_start_hour,
            "break_end_hour": agency.break_end_hour,
            "working_days": [d.strip() for d in days_csv.split(",") if d.strip()],
        },
    }

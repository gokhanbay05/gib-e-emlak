from datetime import timedelta
import random
import re
from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import utc_now
from app.core.mailer import send_verification_code_email
from app.core.security import create_access_token
from app.core.validators import (
    DEFAULT_AGENCY_LOGOS,
    DIGIT_RE,
    EMAIL_RE,
    hash_password,
    mask_tc_identity,
    normalize_and_validate_phone,
    validate_password_strength,
    validate_tc_identity_no,
    validate_ttbs_number,
    verify_password,
)
from app.models import Agency, Customer, User
from app.schemas.auth import (
    ProfileUpdateRequest,
    RegisterRequest,
    ResetPasswordRequest,
    TTBSVerifyRequest,
)
from app.services.auth_session import (
    clear_code_attempts,
    ensure_utc,
    generate_six_digit_code,
    record_failed_code_attempt,
    serialize_user_session,
)


def _validate_person_fields(
    raw_first_name: str,
    raw_last_name: str,
    raw_email: str,
    raw_phone: str,
    db: Session,
    *,
    exclude_user_id: int | None = None,
    duplicate_email_msg: str,
) -> tuple[dict[str, str], str, str, str, str]:
    """Ad, soyad, e-posta ve cep telefonu alanlarını ortak kurallarla doğrular."""
    field_errors: dict[str, str] = {}
    first_name = raw_first_name.strip()
    last_name = raw_last_name.strip()
    if len(first_name) < 2 or DIGIT_RE.search(first_name):
        field_errors["first_name"] = "Ad en az 2 harf olmalı ve rakam içermemelidir."
    elif len(first_name) > 50:
        field_errors["first_name"] = "Ad en fazla 50 karakter olabilir."
    if len(last_name) < 2 or DIGIT_RE.search(last_name):
        field_errors["last_name"] = "Soyad en az 2 harf olmalı ve rakam içermemelidir."
    elif len(last_name) > 50:
        field_errors["last_name"] = "Soyad en fazla 50 karakter olabilir."

    normalized_email = raw_email.strip().lower()
    if not EMAIL_RE.match(normalized_email):
        field_errors["email"] = "Lütfen geçerli bir e-posta adresi giriniz."
    else:
        stmt = select(User).where(func.lower(User.email) == normalized_email)
        if exclude_user_id is not None:
            stmt = stmt.where(User.id != exclude_user_id)
        if db.scalar(stmt) is not None:
            field_errors["email"] = duplicate_email_msg

    phone_ok, formatted_phone, phone_err = normalize_and_validate_phone(raw_phone, is_mobile=True)
    if not phone_ok:
        field_errors["phone"] = phone_err

    return field_errors, first_name, last_name, normalized_email, formatted_phone


def _raise_field_errors(field_errors: dict[str, str]) -> None:
    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail={"message": next(iter(field_errors.values())), "field_errors": field_errors},
    )


def verify_ttbs_document_service(payload: TTBSVerifyRequest, db: Session) -> dict:
    is_valid, province, message = validate_ttbs_number(
        payload.ttbs_document_no,
        db=db,
        agency_model=Agency,
        check_duplicate=payload.check_duplicate,
    )
    return {
        "is_valid": is_valid,
        "ttbs_document_no": re.sub(r"\s+", "", payload.ttbs_document_no or ""),
        "province": province,
        "ministry": "T.C. Ticaret Bakanlığı — TTBS",
        "status": "DOĞRULANDI" if is_valid else "DOĞRULANAMADI",
        "message": message,
    }


def register_user_service(payload: RegisterRequest, db: Session) -> dict:
    field_errors, first_name, last_name, normalized_email, formatted_phone = (
        _validate_person_fields(
            payload.first_name,
            payload.last_name,
            payload.email,
            payload.phone,
            db,
            duplicate_email_msg="Bu e-posta adresi sistemde zaten kayıtlı.",
        )
    )

    if not payload.kvkk_accepted:
        field_errors["kvkk_accepted"] = (
            "KVKK Aydınlatma Metni ve Açık Rıza onaylanmadan kayıt tamamlanamaz."
        )
    pwd_ok, pwd_err = validate_password_strength(payload.password)
    if not pwd_ok:
        field_errors["password"] = pwd_err

    role = payload.role.strip().upper()
    if role not in {"AGENT", "CUSTOMER"}:
        field_errors["role"] = "Geçersiz rol seçimi."

    formatted_office_phone, ttbs_msg, province_name = "", "", ""
    if role == "AGENT":
        ttbs_ok, province_name, ttbs_msg = validate_ttbs_number(
            payload.ttbs_document_no or "", db=db, agency_model=Agency, check_duplicate=True
        )
        if not ttbs_ok:
            field_errors["ttbs_document_no"] = ttbs_msg
        if not payload.agency_name or len(payload.agency_name.strip()) < 3:
            field_errors["agency_name"] = "Emlak ofisi ismi en az 3 karakter olmalıdır."
        elif len(payload.agency_name.strip()) > 100:
            field_errors["agency_name"] = "Emlak ofisi ismi en fazla 100 karakter olabilir."

        off_ok, formatted_office_phone, off_err = normalize_and_validate_phone(
            payload.office_phone or "", is_mobile=False
        )
        if not off_ok:
            field_errors["office_phone"] = off_err
        if not payload.city or not payload.city.strip():
            field_errors["city"] = "Lütfen il seçiniz."
        if not payload.district or not payload.district.strip():
            field_errors["district"] = "Lütfen ilçe seçiniz."
        if not payload.neighborhood or not payload.neighborhood.strip():
            field_errors["neighborhood"] = "Lütfen mahalle seçiniz."
        if not payload.address_detail or len(payload.address_detail.strip()) < 5:
            field_errors["address_detail"] = "Açık adres detayı en az 5 karakter olmalıdır."
        elif len(payload.address_detail.strip()) > 300:
            field_errors["address_detail"] = "Açık adres detayı en fazla 300 karakter olabilir."

    if field_errors:
        _raise_field_errors(field_errors)

    full_name = f"{first_name} {last_name}"
    now_utc = utc_now()
    verification_code = generate_six_digit_code()
    verification_expires = now_utc + timedelta(minutes=15)
    assigned_avatar = (payload.avatar_url or "").strip() or None
    agency_id: int | None = None
    customer_id: int | None = None

    if role == "AGENT":
        assigned_logo = (
            payload.logo_url.strip()
            if payload.logo_url and payload.logo_url.strip()
            else random.choice(DEFAULT_AGENCY_LOGOS)
        )
        new_agency = Agency(
            name=payload.agency_name.strip(),  # type: ignore[union-attr]
            authorized_person=full_name,
            city=payload.city.strip(),  # type: ignore[union-attr]
            district=payload.district.strip(),  # type: ignore[union-attr]
            neighborhood=payload.neighborhood.strip(),  # type: ignore[union-attr]
            address=payload.address_detail.strip(),  # type: ignore[union-attr]
            phone=formatted_office_phone,
            mobile_phone=formatted_phone,
            ttbs_document_no=re.sub(r"\s+", "", payload.ttbs_document_no or ""),
            is_ttbs_verified=True,
            ttbs_status="APPROVED",
            logo_url=assigned_logo,
            description=f"{payload.agency_name.strip()} ({province_name})",
        )
        db.add(new_agency)
        db.flush()
        agency_id = new_agency.id
    else:
        default_agency = db.scalar(select(Agency).order_by(Agency.id.asc()).limit(1))
        new_customer = Customer(
            agency_id=default_agency.id if default_agency else 1,
            first_name=first_name,
            last_name=last_name,
            mobile_phone=formatted_phone,
            email=normalized_email,
            customer_type="ALICI",
            source="SELF_KAYIT",
            notes="Web platformu üzerinden kayıt olan bireysel kullanıcı.",
        )
        db.add(new_customer)
        db.flush()
        customer_id = new_customer.id

    new_user = User(
        full_name=full_name,
        email=normalized_email,
        password_hash=hash_password(payload.password),
        phone=formatted_phone,
        avatar_url=assigned_avatar,
        role=role,
        agency_id=agency_id,
        customer_id=customer_id,
        is_email_verified=False,
        email_verification_code=verification_code,
        email_verification_expires_at=verification_expires,
        kvkk_accepted=True,
        kvkk_accepted_at=now_utc,
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    mail_sent, _ = send_verification_code_email(
        to_email=normalized_email, full_name=full_name, code=verification_code
    )
    msg_prefix = (
        f"Kurumsal kayıt oluşturuldu ({ttbs_msg}). "
        if role == "AGENT"
        else "Bireysel üyelik kaydı oluşturuldu. "
    )
    msg_suffix = (
        f"{normalized_email} adresinize gönderilen 6 haneli doğrulama kodunu giriniz."
        if mail_sent
        else "E-posta doğrulama kodu üretildi. Kodu girerek hesabınızı aktifleştiriniz."
    )
    return {
        "message": msg_prefix + msg_suffix,
        "verification_required": True,
        "email": normalized_email,
        "mail_sent": mail_sent,
        "dev_code": None if mail_sent else verification_code,
    }


def reset_password_service(payload: ResetPasswordRequest, db: Session) -> dict:
    normalized_email = payload.email.strip().lower()
    cleaned_code = re.sub(r"\s+", "", payload.code or "")
    field_errors: dict[str, str] = {}

    pwd_ok, pwd_err = validate_password_strength(payload.new_password)
    if not pwd_ok:
        field_errors["new_password"] = pwd_err
    if len(cleaned_code) != 6 or not cleaned_code.isdigit():
        field_errors["code"] = "6 haneli sıfırlama kodunu giriniz."
    if field_errors:
        _raise_field_errors(field_errors)

    user = db.scalar(select(User).where(func.lower(User.email) == normalized_email))
    expires_at = ensure_utc(user.password_reset_expires_at) if user else None
    if user is None or not user.password_reset_code:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "message": "Şifre sıfırlama kodu hatalı veya geçersiz.",
                "field_errors": {"code": "Sıfırlama kodu eşleşmedi."},
            },
        )

    if user.password_reset_code != cleaned_code:
        record_failed_code_attempt(
            "reset_password",
            user,
            user.password_reset_code,
            db,
            too_many_message="Çok fazla hatalı kod denemesi yapıldı. Mevcut şifre sıfırlama kodu geçersiz kılındı; lütfen yeni kod isteyiniz.",
            wrong_message="Şifre sıfırlama kodu hatalı veya geçersiz.",
            wrong_field_error="Sıfırlama kodu eşleşmedi.",
        )

    if expires_at is None or expires_at < utc_now():
        clear_code_attempts("reset_password", int(user.id), user.password_reset_code)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "message": "Sıfırlama kodunun 30 dakikalık süresi dolmuştur. Lütfen yeni kod isteyiniz.",
                "field_errors": {"code": "Kodun süresi dolmuş."},
            },
        )

    clear_code_attempts("reset_password", int(user.id), user.password_reset_code)
    user.password_hash = hash_password(payload.new_password)
    user.password_reset_code = None
    user.password_reset_expires_at = None
    user.failed_login_attempts = 0
    user.locked_until = None
    user.is_email_verified = True
    db.commit()
    return {"message": "Şifreniz başarıyla güncellendi. Yeni şifrenizle giriş yapabilirsiniz."}


def update_user_profile_service(
    user_id: int,
    payload: ProfileUpdateRequest,
    current_user: User,
    db: Session,
) -> dict:
    if int(current_user.id) != int(user_id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Yalnızca kendi profil bilgilerinizi güncelleyebilirsiniz.",
        )
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Kullanıcı hesabı bulunamadı.")

    field_errors, first_name, last_name, normalized_email, formatted_phone = (
        _validate_person_fields(
            payload.first_name,
            payload.last_name,
            payload.email,
            payload.phone,
            db,
            exclude_user_id=user.id,
            duplicate_email_msg="Bu e-posta adresi başka bir hesap tarafından kullanılıyor.",
        )
    )
    if not payload.current_password or not payload.current_password.strip():
        field_errors["current_password"] = "Bilgilerinizi güncellemek için mevcut şifrenizi girmelisiniz."
    elif not verify_password(payload.current_password, user.password_hash):
        field_errors["current_password"] = "Mevcut şifreniz hatalı."
    if payload.new_password and payload.new_password.strip():
        pwd_ok, pwd_err = validate_password_strength(payload.new_password)
        if not pwd_ok:
            field_errors["new_password"] = pwd_err
    if field_errors:
        _raise_field_errors(field_errors)

    prev_full_name = (user.full_name or "").strip()
    user.full_name = f"{first_name} {last_name}"
    user.email = normalized_email
    user.phone = formatted_phone
    if payload.avatar_url is not None:
        user.avatar_url = payload.avatar_url.strip() or None
    if payload.new_password and payload.new_password.strip():
        user.password_hash = hash_password(payload.new_password.strip())

    if user.customer_id:
        cust = db.get(Customer, user.customer_id)
        if cust:
            cust.first_name, cust.last_name = first_name, last_name
            cust.email, cust.mobile_phone = normalized_email, formatted_phone
    if user.agency_id:
        ag = db.get(Agency, user.agency_id)
        if ag and (ag.authorized_person or "").strip().lower() == prev_full_name.lower():
            ag.authorized_person = user.full_name
            ag.mobile_phone = formatted_phone

    db.commit()
    db.refresh(user)
    return {
        "message": "Profil bilgileriniz güncellendi.",
        "access_token": create_access_token(user),
        "user": serialize_user_session(user, db),
    }


def verify_tc_identity_service(payload: dict) -> dict:
    """Nüfus ve Vatandaşlık İşleri (NVİ) Simülasyonu ile T.C. Kimlik doğrulaması."""
    raw_tc = str(payload.get("tc_identity_no") or "").strip()
    ok, cleaned, err_msg = validate_tc_identity_no(raw_tc)
    if not ok:
        return {"is_valid": False, "tc_identity_no": raw_tc, "message": err_msg}
    return {
        "is_valid": True,
        "tc_identity_no": cleaned,
        "message": f"NVİ Kimlik Doğrulama Servisi: {mask_tc_identity(cleaned)} doğrulandı.",
    }

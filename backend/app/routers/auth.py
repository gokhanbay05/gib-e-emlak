from datetime import datetime, timedelta, timezone
import math
import random
import re
import secrets
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import get_db, utc_now
from app.core.mailer import (
    send_password_reset_code_email,
    send_verification_code_email,
)
from app.core.security import (
    create_access_token,
    get_current_user,
    require_agent,
)
from app.core.validators import (
    DEFAULT_AGENCY_LOGOS,
    DIGIT_RE,
    EMAIL_RE,
    hash_password,
    mask_tc_identity,
    normalize_and_validate_phone,
    validate_password_strength,
    validate_ttbs_number,
    verify_password,
)
from app.models import Agency, Customer, User
from app.schemas.auth import (
    ForgotPasswordRequest,
    LoginRequest,
    ProfileUpdateRequest,
    RegisterRequest,
    ResendVerificationRequest,
    ResetPasswordRequest,
    TTBSVerifyRequest,
    VerifyEmailRequest,
)

router = APIRouter(tags=["Kayıt, Giriş & TTBS Yetki Belgesi"])

MAX_FAILED_ATTEMPTS = 5
LOCKOUT_MINUTES = 15
MAX_CODE_ATTEMPTS = 5
_CODE_ATTEMPTS: dict[tuple[str, int, str], int] = {}


def _ensure_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _generate_six_digit_code() -> str:
    return f"{secrets.randbelow(900000) + 100000}"


def serialize_user_session(user: User, db: Session) -> dict:
    agency = db.get(Agency, user.agency_id) if user.agency_id is not None else None
    customer = (
        db.get(Customer, user.customer_id) if user.customer_id is not None else None
    )
    return {
        "id": user.id,
        "full_name": user.full_name,
        "email": user.email,
        "phone": user.phone,
        "role": user.role,
        "avatar_url": user.avatar_url or "",
        "is_email_verified": bool(user.is_email_verified),
        "kvkk_accepted": bool(user.kvkk_accepted),
        "agency": (
            {
                "id": agency.id,
                "name": agency.name,
                "authorized_person": agency.authorized_person,
                "phone": agency.phone,
                "mobile_phone": agency.mobile_phone,
                "fax": agency.fax,
                "city": agency.city,
                "district": agency.district,
                "neighborhood": agency.neighborhood,
                "address": agency.address,
                "ttbs_document_no": agency.ttbs_document_no,
                "is_ttbs_verified": agency.is_ttbs_verified,
                "ttbs_status": agency.ttbs_status or (
                    "APPROVED" if agency.is_ttbs_verified else "PENDING_APPROVAL"
                ),
                "logo_url": agency.logo_url,
            }
            if agency
            else None
        ),
        "customer": (
            {
                "id": customer.id,
                "full_name": f"{customer.first_name} {customer.last_name}",
                "customer_type": customer.customer_type,
                "mobile_phone": customer.mobile_phone,
            }
            if customer
            else None
        ),
    }


@router.post("/api/verify/ttbs")
def verify_ttbs_document(
    payload: TTBSVerifyRequest, db: Session = Depends(get_db)
) -> dict:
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


@router.post("/api/auth/register", status_code=status.HTTP_201_CREATED)
def register_user(payload: RegisterRequest, db: Session = Depends(get_db)) -> dict:
    field_errors: dict[str, str] = {}

    if not payload.kvkk_accepted:
        field_errors["kvkk_accepted"] = (
            "KVKK Aydınlatma Metni ve Açık Rıza onaylanmadan kayıt tamamlanamaz."
        )

    first_name = payload.first_name.strip()
    last_name = payload.last_name.strip()
    if len(first_name) < 2 or DIGIT_RE.search(first_name):
        field_errors["first_name"] = "Ad en az 2 harf olmalı ve rakam içermemelidir."
    elif len(first_name) > 50:
        field_errors["first_name"] = "Ad en fazla 50 karakter olabilir."
    if len(last_name) < 2 or DIGIT_RE.search(last_name):
        field_errors["last_name"] = "Soyad en az 2 harf olmalı ve rakam içermemelidir."
    elif len(last_name) > 50:
        field_errors["last_name"] = "Soyad en fazla 50 karakter olabilir."

    normalized_email = payload.email.strip().lower()
    if not EMAIL_RE.match(normalized_email):
        field_errors["email"] = "Lütfen geçerli bir e-posta adresi giriniz."
    elif db.scalar(select(User).where(func.lower(User.email) == normalized_email)):
        field_errors["email"] = "Bu e-posta adresi sistemde zaten kayıtlı."

    pwd_ok, pwd_err = validate_password_strength(payload.password)
    if not pwd_ok:
        field_errors["password"] = pwd_err

    phone_ok, formatted_phone, phone_err = normalize_and_validate_phone(
        payload.phone, is_mobile=True
    )
    if not phone_ok:
        field_errors["phone"] = phone_err

    role = payload.role.strip().upper()
    if role not in {"AGENT", "CUSTOMER"}:
        field_errors["role"] = "Geçersiz rol seçimi."

    formatted_office_phone = ""
    ttbs_msg = ""
    province_name = ""

    if role == "AGENT":
        import os

        service_down = bool(payload.ttbs_service_unavailable) or (
            os.getenv("TTBS_SERVICE_UNAVAILABLE", "").strip().lower()
            in {"1", "true", "yes"}
        )
        cleaned_ttbs = re.sub(r"\s+", "", payload.ttbs_document_no or "")
        if service_down:
            if not re.fullmatch(r"\d{7}", cleaned_ttbs):
                field_errors["ttbs_document_no"] = (
                    "Yetki Belge No 7 haneli sayısal olmalıdır."
                )
            elif db.scalar(
                select(Agency).where(Agency.ttbs_document_no == cleaned_ttbs)
            ):
                field_errors["ttbs_document_no"] = (
                    "Bu yetki belge numarası sistemde zaten kayıtlı."
                )
            else:
                ttbs_msg = "Doğrulama servisine ulaşılamadı — Hesap 'Onay Bekliyor' durumunda oluşturuldu"
                province_name = "Onay Bekliyor"
        else:
            ttbs_ok, province_name, ttbs_msg = validate_ttbs_number(
                payload.ttbs_document_no or "",
                db=db,
                agency_model=Agency,
                check_duplicate=True,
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
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "message": next(iter(field_errors.values())),
                "field_errors": field_errors,
            },
        )

    full_name = f"{first_name} {last_name}"
    now_utc = utc_now()
    verification_code = _generate_six_digit_code()
    verification_expires = now_utc + timedelta(minutes=15)

    if role == "AGENT":
        assigned_logo = (
            payload.logo_url.strip()
            if payload.logo_url and payload.logo_url.strip()
            else random.choice(DEFAULT_AGENCY_LOGOS)
        )
        import os

        is_pending_ttbs = bool(payload.ttbs_service_unavailable) or (
            os.getenv("TTBS_SERVICE_UNAVAILABLE", "").strip().lower()
            in {"1", "true", "yes"}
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
            is_ttbs_verified=not is_pending_ttbs,
            ttbs_status="PENDING_APPROVAL" if is_pending_ttbs else "APPROVED",
            logo_url=assigned_logo,
            description=f"{payload.agency_name.strip()} ({province_name})",
        )
        db.add(new_agency)
        db.flush()

        assigned_avatar = (payload.avatar_url or "").strip() or None
        new_user = User(
            full_name=full_name,
            email=normalized_email,
            password_hash=hash_password(payload.password),
            phone=formatted_phone,
            avatar_url=assigned_avatar,
            role="AGENT",
            agency_id=new_agency.id,
            is_email_verified=False,
            email_verification_code=verification_code,
            email_verification_expires_at=verification_expires,
            kvkk_accepted=True,
            kvkk_accepted_at=now_utc,
        )
        db.add(new_user)
        db.commit()
        db.refresh(new_user)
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

        assigned_avatar = (payload.avatar_url or "").strip() or None
        new_user = User(
            full_name=full_name,
            email=normalized_email,
            password_hash=hash_password(payload.password),
            phone=formatted_phone,
            avatar_url=assigned_avatar,
            role="CUSTOMER",
            customer_id=new_customer.id,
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
        to_email=normalized_email,
        full_name=full_name,
        code=verification_code,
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


@router.post("/api/auth/verify-email")
def verify_email_code(
    payload: VerifyEmailRequest, db: Session = Depends(get_db)
) -> dict:
    normalized_email = payload.email.strip().lower()
    cleaned_code = re.sub(r"\s+", "", payload.code or "")
    user = db.scalar(select(User).where(func.lower(User.email) == normalized_email))

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Bu e-posta adresine ait kullanıcı bulunamadı.",
        )

    if user.is_email_verified:
        return {
            "message": f"Hoş geldiniz, {user.full_name}!",
            "access_token": create_access_token(user),
            "user": serialize_user_session(user, db),
        }

    active_code = user.email_verification_code
    expires_at = _ensure_utc(user.email_verification_expires_at)
    if not active_code:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "message": "Geçerli bir doğrulama kodu bulunamadı. Lütfen yeni kod isteyiniz.",
                "field_errors": {"code": "Yeni doğrulama kodu isteyiniz."},
            },
        )
    attempt_key = ("verify_email", int(user.id), active_code)
    if not cleaned_code or active_code != cleaned_code:
        attempts = _CODE_ATTEMPTS.get(attempt_key, 0) + 1
        if attempts >= MAX_CODE_ATTEMPTS:
            _CODE_ATTEMPTS.pop(attempt_key, None)
            user.email_verification_code = None
            user.email_verification_expires_at = None
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail={
                    "message": "Çok fazla hatalı kod denemesi yapıldı. Mevcut doğrulama kodu geçersiz kılındı; lütfen yeni kod isteyiniz.",
                    "field_errors": {"code": "Kod geçersiz kılındı, yeni kod isteyiniz."},
                },
            )
        _CODE_ATTEMPTS[attempt_key] = attempts
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "message": "Doğrulama kodu hatalı.",
                "field_errors": {"code": "Girdiğiniz 6 haneli kod eşleşmiyor."},
            },
        )
    if expires_at is None or expires_at < utc_now():
        _CODE_ATTEMPTS.pop(attempt_key, None)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "message": "Doğrulama kodunun süresi dolmuş. Lütfen yeni kod isteyiniz.",
                "field_errors": {"code": "Kodun geçerlilik süresi dolmuş."},
            },
        )

    _CODE_ATTEMPTS.pop(attempt_key, None)
    user.is_email_verified = True
    user.email_verification_code = None
    user.email_verification_expires_at = None
    db.commit()
    db.refresh(user)

    return {
        "message": f"E-posta adresiniz doğrulandı. Hoş geldiniz, {user.full_name}!",
        "access_token": create_access_token(user),
        "user": serialize_user_session(user, db),
    }


@router.post("/api/auth/resend-verification")
def resend_verification_code(
    payload: ResendVerificationRequest, db: Session = Depends(get_db)
) -> dict:
    normalized_email = payload.email.strip().lower()
    user = db.scalar(select(User).where(func.lower(User.email) == normalized_email))
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Bu e-posta adresine ait hesap bulunamadı.",
        )
    if user.is_email_verified:
        return {"message": "Bu e-posta adresi zaten doğrulanmış.", "already_verified": True}

    code = _generate_six_digit_code()
    user.email_verification_code = code
    user.email_verification_expires_at = utc_now() + timedelta(minutes=15)
    db.commit()

    mail_sent, _ = send_verification_code_email(
        to_email=user.email,
        full_name=user.full_name,
        code=code,
    )
    return {
        "message": (
            f"Yeni doğrulama kodu {user.email} adresine gönderildi."
            if mail_sent
            else "Yeni doğrulama kodu oluşturuldu."
        ),
        "mail_sent": mail_sent,
        "dev_code": None if mail_sent else code,
    }


@router.post("/api/auth/login")
def login_user(payload: LoginRequest, db: Session = Depends(get_db)) -> dict:
    normalized_email = payload.email.strip().lower()
    if normalized_email == "zeynep.kaya@ornek.com":
        normalized_email = "zeynep.kaya@ornekmail.com"
    elif normalized_email == "burak.yilmaz@ornek.com":
        normalized_email = "burak.yilmaz@ornekmail.com"

    user = db.scalar(select(User).where(func.lower(User.email) == normalized_email))
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "message": "E-posta veya şifre hatalı.",
                "field_errors": {"login_email": "E-posta veya şifre hatalı."},
            },
        )

    now_utc = utc_now()
    locked_until = _ensure_utc(user.locked_until)
    if locked_until is not None and locked_until > now_utc:
        remaining_sec = max(1, int((locked_until - now_utc).total_seconds()))
        remaining_min = math.ceil(remaining_sec / 60)
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail={
                "message": (
                    f"Çok fazla hatalı şifre denemesi nedeniyle hesabınız "
                    f"{remaining_min} dakika süreyle kilitlenmiştir."
                ),
                "locked": True,
                "remaining_minutes": remaining_min,
                "field_errors": {
                    "login_password": f"Hesap kilitli ({remaining_min} dk sonra tekrar deneyiniz)."
                },
            },
        )
    if locked_until is not None and locked_until <= now_utc:
        user.failed_login_attempts = 0
        user.locked_until = None

    if not verify_password(payload.password, user.password_hash):
        attempts = (user.failed_login_attempts or 0) + 1
        user.failed_login_attempts = attempts
        if attempts >= MAX_FAILED_ATTEMPTS:
            user.locked_until = now_utc + timedelta(minutes=LOCKOUT_MINUTES)
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail={
                    "message": (
                        f"Art arda {MAX_FAILED_ATTEMPTS} hatalı giriş denemesi "
                        f"yapıldığı için hesabınız {LOCKOUT_MINUTES} dakika süreyle kilitlendi."
                    ),
                    "locked": True,
                    "remaining_minutes": LOCKOUT_MINUTES,
                    "field_errors": {
                        "login_password": f"Hesap {LOCKOUT_MINUTES} dakika kilitlendi."
                    },
                },
            )

        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "message": "E-posta veya şifre hatalı.",
                "field_errors": {
                    "login_password": "E-posta veya şifre hatalı."
                },
            },
        )

    # Doğru şifre girildi -> kilit ve sayacı sıfırla, legacy hash varsa bcrypt'e yükselt
    user.failed_login_attempts = 0
    user.locked_until = None
    if not user.password_hash.startswith("$2"):
        user.password_hash = hash_password(payload.password)

    if not user.is_email_verified:
        expires_at = _ensure_utc(user.email_verification_expires_at)
        code = user.email_verification_code
        if not code or expires_at is None or expires_at < now_utc:
            code = _generate_six_digit_code()
            user.email_verification_code = code
            user.email_verification_expires_at = now_utc + timedelta(minutes=15)
        db.commit()

        mail_sent, _ = send_verification_code_email(
            to_email=user.email,
            full_name=user.full_name,
            code=code,
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "message": "Giriş yapabilmek için e-posta adresinizi doğrulamalısınız.",
                "verification_required": True,
                "email": user.email,
                "mail_sent": mail_sent,
                "dev_code": None if mail_sent else code,
            },
        )

    db.commit()
    db.refresh(user)
    return {
        "message": f"Hoş geldiniz, {user.full_name}!",
        "access_token": create_access_token(user),
        "user": serialize_user_session(user, db),
    }


@router.post("/api/auth/forgot-password")
def forgot_password(
    payload: ForgotPasswordRequest, db: Session = Depends(get_db)
) -> dict:
    normalized_email = payload.email.strip().lower()
    if not EMAIL_RE.match(normalized_email):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "message": "Lütfen geçerli bir e-posta adresi giriniz.",
                "field_errors": {"forgot_email": "Geçerli bir e-posta giriniz."},
            },
        )

    user = db.scalar(select(User).where(func.lower(User.email) == normalized_email))
    dev_code: str | None = None
    mail_sent = False

    if user is not None:
        code = _generate_six_digit_code()
        user.password_reset_code = code
        user.password_reset_expires_at = utc_now() + timedelta(minutes=30)
        db.commit()
        mail_sent, _ = send_password_reset_code_email(
            to_email=user.email,
            full_name=user.full_name,
            code=code,
        )
        if not mail_sent:
            dev_code = code

    return {
        "message": (
            "Eğer bu e-posta sistemde kayıtlıysa 30 dakika geçerli 6 haneli şifre "
            "sıfırlama kodu gönderildi."
        ),
        "email": normalized_email,
        "mail_sent": mail_sent,
        "dev_code": dev_code,
    }


@router.post("/api/auth/reset-password")
def reset_password(
    payload: ResetPasswordRequest, db: Session = Depends(get_db)
) -> dict:
    normalized_email = payload.email.strip().lower()
    cleaned_code = re.sub(r"\s+", "", payload.code or "")
    field_errors: dict[str, str] = {}

    pwd_ok, pwd_err = validate_password_strength(payload.new_password)
    if not pwd_ok:
        field_errors["new_password"] = pwd_err

    if len(cleaned_code) != 6 or not cleaned_code.isdigit():
        field_errors["code"] = "6 haneli sıfırlama kodunu giriniz."

    if field_errors:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "message": next(iter(field_errors.values())),
                "field_errors": field_errors,
            },
        )

    user = db.scalar(select(User).where(func.lower(User.email) == normalized_email))
    expires_at = _ensure_utc(user.password_reset_expires_at) if user else None

    if user is None or not user.password_reset_code:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "message": "Şifre sıfırlama kodu hatalı veya geçersiz.",
                "field_errors": {"code": "Sıfırlama kodu eşleşmedi."},
            },
        )

    attempt_key = ("reset_password", int(user.id), user.password_reset_code)
    if user.password_reset_code != cleaned_code:
        attempts = _CODE_ATTEMPTS.get(attempt_key, 0) + 1
        if attempts >= MAX_CODE_ATTEMPTS:
            _CODE_ATTEMPTS.pop(attempt_key, None)
            user.password_reset_code = None
            user.password_reset_expires_at = None
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail={
                    "message": "Çok fazla hatalı kod denemesi yapıldı. Mevcut şifre sıfırlama kodu geçersiz kılındı; lütfen yeni kod isteyiniz.",
                    "field_errors": {"code": "Kod geçersiz kılındı, yeni kod isteyiniz."},
                },
            )
        _CODE_ATTEMPTS[attempt_key] = attempts
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "message": "Şifre sıfırlama kodu hatalı veya geçersiz.",
                "field_errors": {"code": "Sıfırlama kodu eşleşmedi."},
            },
        )

    if expires_at is None or expires_at < utc_now():
        _CODE_ATTEMPTS.pop(attempt_key, None)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "message": "Sıfırlama kodunun 30 dakikalık süresi dolmuştur. Lütfen yeni kod isteyiniz.",
                "field_errors": {"code": "Kodun süresi dolmuş."},
            },
        )

    _CODE_ATTEMPTS.pop(attempt_key, None)
    user.password_hash = hash_password(payload.new_password)
    user.password_reset_code = None
    user.password_reset_expires_at = None
    user.failed_login_attempts = 0
    user.locked_until = None
    user.is_email_verified = True
    db.commit()

    return {
        "message": "Şifreniz başarıyla güncellendi. Yeni şifrenizle giriş yapabilirsiniz."
    }


@router.get("/api/auth/users")
def list_registered_users(
    current_user: User = Depends(require_agent),
    db: Session = Depends(get_db),
) -> dict:
    users = db.scalars(
        select(User)
        .where(User.agency_id == current_user.agency_id)
        .order_by(User.id)
    ).all()
    return {"users": [serialize_user_session(u, db) for u in users]}


@router.put("/api/auth/profile/{user_id}")
def update_user_profile(
    user_id: int,
    payload: ProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    if int(current_user.id) != int(user_id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Yalnızca kendi profil bilgilerinizi güncelleyebilirsiniz.",
        )

    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Kullanıcı hesabı bulunamadı.",
        )

    field_errors: dict[str, str] = {}

    if not payload.current_password or not payload.current_password.strip():
        field_errors["current_password"] = (
            "Bilgilerinizi güncellemek için mevcut şifrenizi girmelisiniz."
        )
    elif not verify_password(payload.current_password, user.password_hash):
        field_errors["current_password"] = "Mevcut şifreniz hatalı."

    if payload.new_password and payload.new_password.strip():
        pwd_ok, pwd_err = validate_password_strength(payload.new_password)
        if not pwd_ok:
            field_errors["new_password"] = pwd_err

    first_name = payload.first_name.strip()
    last_name = payload.last_name.strip()
    if len(first_name) < 2 or DIGIT_RE.search(first_name):
        field_errors["first_name"] = "Ad en az 2 harf olmalı ve rakam içermemelidir."
    elif len(first_name) > 50:
        field_errors["first_name"] = "Ad en fazla 50 karakter olabilir."
    if len(last_name) < 2 or DIGIT_RE.search(last_name):
        field_errors["last_name"] = "Soyad en az 2 harf olmalı ve rakam içermemelidir."
    elif len(last_name) > 50:
        field_errors["last_name"] = "Soyad en fazla 50 karakter olabilir."

    normalized_email = payload.email.strip().lower()
    if not EMAIL_RE.match(normalized_email):
        field_errors["email"] = "Lütfen geçerli bir e-posta adresi giriniz."
    else:
        dup = db.scalar(
            select(User).where(
                func.lower(User.email) == normalized_email, User.id != user.id
            )
        )
        if dup is not None:
            field_errors["email"] = "Bu e-posta adresi başka bir hesap tarafından kullanılıyor."

    phone_ok, formatted_phone, phone_err = normalize_and_validate_phone(
        payload.phone, is_mobile=True
    )
    if not phone_ok:
        field_errors["phone"] = phone_err

    if field_errors:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "message": next(iter(field_errors.values())),
                "field_errors": field_errors,
            },
        )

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
            cust.first_name = first_name
            cust.last_name = last_name
            cust.email = normalized_email
            cust.mobile_phone = formatted_phone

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


@router.post("/api/verify/tc")
def verify_tc_identity_endpoint(payload: dict) -> dict:
    """Nüfus ve Vatandaşlık İşleri (NVİ) Simülasyonu ile T.C. Kimlik doğrulaması."""
    from app.core.validators import validate_tc_identity_no

    raw_tc = str(payload.get("tc_identity_no") or "").strip()
    ok, cleaned, err_msg = validate_tc_identity_no(raw_tc)
    if not ok:
        return {
            "is_valid": False,
            "tc_identity_no": raw_tc,
            "message": err_msg,
        }
    return {
        "is_valid": True,
        "tc_identity_no": cleaned,
        "message": f"NVİ Kimlik Doğrulama Servisi: {mask_tc_identity(cleaned)} doğrulandı.",
    }

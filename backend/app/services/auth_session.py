from datetime import datetime, timedelta, timezone
import math
import re
import secrets
from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import utc_now
from app.core.mailer import (
    send_password_reset_code_email,
    send_verification_code_email,
)
from app.core.security import create_access_token
from app.core.validators import EMAIL_RE, hash_password, verify_password
from app.models import Agency, Customer, User
from app.schemas.auth import (
    ForgotPasswordRequest,
    LoginRequest,
    ResendVerificationRequest,
    VerifyEmailRequest,
)

MAX_FAILED_ATTEMPTS = 5
LOCKOUT_MINUTES = 15
MAX_CODE_ATTEMPTS = 5
_CODE_ATTEMPTS: dict[tuple[str, int, str], int] = {}

LEGACY_EMAIL_ALIASES = {
    "zeynep.kaya@ornek.com": "zeynep.kaya@ornekmail.com",
    "burak.yilmaz@ornek.com": "burak.yilmaz@ornekmail.com",
}


def ensure_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)


def generate_six_digit_code() -> str:
    return f"{secrets.randbelow(900000) + 100000}"


def record_failed_code_attempt(
    scope: str,
    user: User,
    active_code: str,
    db: Session,
    *,
    too_many_message: str,
    wrong_message: str,
    wrong_field_error: str,
) -> None:
    """Doğrulama/sıfırlama kodu hatalı girildiğinde deneme sayacını günceller ve 5 hatada kodu iptal eder."""
    attempt_key = (scope, int(user.id), active_code)
    attempts = _CODE_ATTEMPTS.get(attempt_key, 0) + 1
    if attempts >= MAX_CODE_ATTEMPTS:
        _CODE_ATTEMPTS.pop(attempt_key, None)
        if scope == "verify_email":
            user.email_verification_code = None
            user.email_verification_expires_at = None
        else:
            user.password_reset_code = None
            user.password_reset_expires_at = None
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail={
                "message": too_many_message,
                "field_errors": {"code": "Kod geçersiz kılındı, yeni kod isteyiniz."},
            },
        )
    _CODE_ATTEMPTS[attempt_key] = attempts
    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail={"message": wrong_message, "field_errors": {"code": wrong_field_error}},
    )


def clear_code_attempts(scope: str, user_id: int, code: str) -> None:
    _CODE_ATTEMPTS.pop((scope, int(user_id), code), None)


def serialize_user_session(user: User, db: Session) -> dict:
    agency = db.get(Agency, user.agency_id) if user.agency_id is not None else None
    customer = db.get(Customer, user.customer_id) if user.customer_id is not None else None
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
                "ttbs_status": agency.ttbs_status
                or ("APPROVED" if agency.is_ttbs_verified else "PENDING_APPROVAL"),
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


def verify_email_code_service(payload: VerifyEmailRequest, db: Session) -> dict:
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
    expires_at = ensure_utc(user.email_verification_expires_at)
    if not active_code:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "message": "Geçerli bir doğrulama kodu bulunamadı. Lütfen yeni kod isteyiniz.",
                "field_errors": {"code": "Yeni doğrulama kodu isteyiniz."},
            },
        )
    if not cleaned_code or active_code != cleaned_code:
        record_failed_code_attempt(
            "verify_email",
            user,
            active_code,
            db,
            too_many_message="Çok fazla hatalı kod denemesi yapıldı. Mevcut doğrulama kodu geçersiz kılındı; lütfen yeni kod isteyiniz.",
            wrong_message="Doğrulama kodu hatalı.",
            wrong_field_error="Girdiğiniz 6 haneli kod eşleşmiyor.",
        )
    if expires_at is None or expires_at < utc_now():
        clear_code_attempts("verify_email", int(user.id), active_code)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "message": "Doğrulama kodunun süresi dolmuş. Lütfen yeni kod isteyiniz.",
                "field_errors": {"code": "Kodun geçerlilik süresi dolmuş."},
            },
        )

    clear_code_attempts("verify_email", int(user.id), active_code)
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


def resend_verification_code_service(payload: ResendVerificationRequest, db: Session) -> dict:
    normalized_email = payload.email.strip().lower()
    user = db.scalar(select(User).where(func.lower(User.email) == normalized_email))
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Bu e-posta adresine ait hesap bulunamadı.",
        )
    if user.is_email_verified:
        return {"message": "Bu e-posta adresi zaten doğrulanmış.", "already_verified": True}

    code = generate_six_digit_code()
    user.email_verification_code = code
    user.email_verification_expires_at = utc_now() + timedelta(minutes=15)
    db.commit()

    mail_sent, _ = send_verification_code_email(
        to_email=user.email, full_name=user.full_name, code=code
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


def login_user_service(payload: LoginRequest, db: Session) -> dict:
    normalized_email = LEGACY_EMAIL_ALIASES.get(
        payload.email.strip().lower(), payload.email.strip().lower()
    )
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
    locked_until = ensure_utc(user.locked_until)
    if locked_until is not None and locked_until > now_utc:
        remaining_min = math.ceil(max(1, int((locked_until - now_utc).total_seconds())) / 60)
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
                    "field_errors": {"login_password": f"Hesap {LOCKOUT_MINUTES} dakika kilitlendi."},
                },
            )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "message": "E-posta veya şifre hatalı.",
                "field_errors": {"login_password": "E-posta veya şifre hatalı."},
            },
        )

    # Doğru şifre girildi -> kilit ve sayacı sıfırla, legacy hash varsa bcrypt'e yükselt
    user.failed_login_attempts = 0
    user.locked_until = None
    if not user.password_hash.startswith("$2"):
        user.password_hash = hash_password(payload.password)

    if not user.is_email_verified:
        expires_at = ensure_utc(user.email_verification_expires_at)
        code = user.email_verification_code
        if not code or expires_at is None or expires_at < now_utc:
            code = generate_six_digit_code()
            user.email_verification_code = code
            user.email_verification_expires_at = now_utc + timedelta(minutes=15)
        db.commit()
        mail_sent, _ = send_verification_code_email(
            to_email=user.email, full_name=user.full_name, code=code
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


def forgot_password_service(payload: ForgotPasswordRequest, db: Session) -> dict:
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
        code = generate_six_digit_code()
        user.password_reset_code = code
        user.password_reset_expires_at = utc_now() + timedelta(minutes=30)
        db.commit()
        mail_sent, _ = send_password_reset_code_email(
            to_email=user.email, full_name=user.full_name, code=code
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


def list_registered_users_service(current_user: User, db: Session) -> dict:
    users = db.scalars(
        select(User).where(User.agency_id == current_user.agency_id).order_by(User.id)
    ).all()
    return {"users": [serialize_user_session(u, db) for u in users]}

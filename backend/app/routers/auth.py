from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, require_agent
from app.models import User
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
from app.services.auth_service import (
    register_user_service,
    reset_password_service,
    update_user_profile_service,
    verify_tc_identity_service,
    verify_ttbs_document_service,
)
from app.services.auth_session import (
    forgot_password_service,
    list_registered_users_service,
    login_user_service,
    resend_verification_code_service,
    serialize_user_session,
    verify_email_code_service,
)

router = APIRouter(tags=["Kayıt, Giriş & TTBS Yetki Belgesi"])

__all__ = ["router", "serialize_user_session"]


@router.post("/api/verify/ttbs")
def verify_ttbs_document(
    payload: TTBSVerifyRequest, db: Session = Depends(get_db)
) -> dict:
    return verify_ttbs_document_service(payload, db)


@router.post("/api/auth/register", status_code=status.HTTP_201_CREATED)
def register_user(payload: RegisterRequest, db: Session = Depends(get_db)) -> dict:
    return register_user_service(payload, db)


@router.post("/api/auth/verify-email")
def verify_email_code(
    payload: VerifyEmailRequest, db: Session = Depends(get_db)
) -> dict:
    return verify_email_code_service(payload, db)


@router.post("/api/auth/resend-verification")
def resend_verification_code(
    payload: ResendVerificationRequest, db: Session = Depends(get_db)
) -> dict:
    return resend_verification_code_service(payload, db)


@router.post("/api/auth/login")
def login_user(payload: LoginRequest, db: Session = Depends(get_db)) -> dict:
    return login_user_service(payload, db)


@router.post("/api/auth/forgot-password")
def forgot_password(
    payload: ForgotPasswordRequest, db: Session = Depends(get_db)
) -> dict:
    return forgot_password_service(payload, db)


@router.post("/api/auth/reset-password")
def reset_password(
    payload: ResetPasswordRequest, db: Session = Depends(get_db)
) -> dict:
    return reset_password_service(payload, db)


@router.get("/api/auth/users")
def list_registered_users(
    current_user: User = Depends(require_agent),
    db: Session = Depends(get_db),
) -> dict:
    return list_registered_users_service(current_user, db)


@router.put("/api/auth/profile/{user_id}")
def update_user_profile(
    user_id: int,
    payload: ProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    return update_user_profile_service(user_id, payload, current_user, db)


@router.post("/api/verify/tc")
def verify_tc_identity_endpoint(payload: dict) -> dict:
    """Nüfus ve Vatandaşlık İşleri (NVİ) Simülasyonu ile T.C. Kimlik doğrulaması."""
    return verify_tc_identity_service(payload)

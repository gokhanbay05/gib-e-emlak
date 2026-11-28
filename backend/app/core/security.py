from datetime import datetime, timedelta, timezone
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
import jwt
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.models import User

ALGORITHM = "HS256"
bearer_scheme = HTTPBearer(auto_error=False)


def create_access_token(user: User) -> str:
    """Kullanıcı kimliği, rolü ve ofis kapsamı için imzalı JWT erişim anahtarı üretir."""
    now = datetime.now(timezone.utc)
    exp = now + timedelta(minutes=settings.jwt_expire_minutes)
    payload = {
        "sub": str(user.id),
        "role": user.role,
        "agency_id": user.agency_id,
        "customer_id": user.customer_id,
        "iat": int(now.timestamp()),
        "exp": int(exp.timestamp()),
    }
    return jwt.encode(payload, settings.jwt_secret_key, algorithm=ALGORITHM)


def decode_access_token(token: str) -> dict | None:
    try:
        return jwt.decode(
            token, settings.jwt_secret_key, algorithms=[ALGORITHM]
        )
    except jwt.PyJWTError:
        return None


def get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User | None:
    """Herkese açık uçlarda geçerli oturumu (varsa) çözer, yoksa None döner."""
    if not credentials or not credentials.credentials:
        return None
    payload = decode_access_token(credentials.credentials)
    if not payload or "sub" not in payload:
        return None
    try:
        user_id = int(payload["sub"])
    except (TypeError, ValueError):
        return None
    return db.get(User, user_id)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    """Korumalı uçlarda geçerli JWT Bearer oturumunu zorunlu tutar."""
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Bu işlem için oturum açmanız gerekmektedir.",
        )
    payload = decode_access_token(credentials.credentials)
    if not payload or "sub" not in payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Oturum süreniz dolmuş veya geçersiz. Lütfen tekrar giriş yapınız.",
        )
    try:
        user_id = int(payload["sub"])
    except (TypeError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Geçersiz oturum kimliği.",
        ) from exc

    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Kullanıcı hesabı bulunamadı.",
        )
    return user


def require_agent(current_user: User = Depends(get_current_user)) -> User:
    """Yalnızca kurumsal emlak ofisi / danışman (AGENT) rollerine izin verir."""
    if current_user.role != "AGENT" or current_user.agency_id is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Bu işlem yalnızca yetkili emlak ofisi hesapları içindir.",
        )
    return current_user


def assert_agency_access(current_user: User, target_agency_id: int | None) -> None:
    """Başka bir emlak ofisinin verisine erişim veya değişiklik yapılmasını engeller."""
    if current_user.role != "AGENT" or current_user.agency_id is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Kurumsal ofis yetkisi gereklidir.",
        )
    if target_agency_id is not None and int(target_agency_id) != int(current_user.agency_id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Yetki ihlali: Yalnızca kendi emlak ofisinize ait veriler üzerinde işlem yapabilirsiniz.",
        )

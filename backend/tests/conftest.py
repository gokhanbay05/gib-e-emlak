"""Ortak pytest yapılandırması, çevrimdışı modül stub'ları ve in-memory SQLite oturumları."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import secrets
import sys
import time
import types
from pathlib import Path
from typing import Generator

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64url_decode(encoded: str) -> bytes:
    padding = "=" * (-len(encoded) % 4)
    return base64.urlsafe_b64decode(encoded + padding)


def _install_jwt_stub_if_missing() -> bool:
    """PyJWT (jwt) kurulu değilse yalnızca çevrimdışı testler için bellek içi stub yükler."""
    try:
        import jwt as existing_jwt

        return bool(getattr(existing_jwt, "_is_offline_stub", False))
    except ModuleNotFoundError:
        pass

    jwt_stub = types.ModuleType("jwt")
    jwt_stub._is_offline_stub = True  # type: ignore[attr-defined]

    class PyJWTError(Exception):
        """Çevrimdışı test ortamı için PyJWTError taklidi."""

    def encode(payload: dict, key: str, algorithm: str = "HS256") -> str:
        header = {"alg": algorithm, "typ": "JWT"}
        header_seg = _b64url_encode(
            json.dumps(header, separators=(",", ":"), sort_keys=True).encode("utf-8")
        )
        payload_seg = _b64url_encode(
            json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8")
        )
        signing_input = f"{header_seg}.{payload_seg}".encode("ascii")
        sig = hmac.new(key.encode("utf-8"), signing_input, hashlib.sha256).digest()
        return f"{header_seg}.{payload_seg}.{_b64url_encode(sig)}"

    def decode(
        token: str, key: str, algorithms: list[str] | None = None
    ) -> dict:
        if not isinstance(token, str) or token.count(".") != 2:
            raise PyJWTError("Invalid token format")
        header_seg, payload_seg, sig_seg = token.split(".")
        signing_input = f"{header_seg}.{payload_seg}".encode("ascii")
        expected_sig = hmac.new(
            key.encode("utf-8"), signing_input, hashlib.sha256
        ).digest()
        try:
            actual_sig = _b64url_decode(sig_seg)
            payload_bytes = _b64url_decode(payload_seg)
            payload = json.loads(payload_bytes.decode("utf-8"))
        except Exception as exc:  # noqa: BLE001
            raise PyJWTError("Malformed token") from exc
        if not hmac.compare_digest(actual_sig, expected_sig):
            raise PyJWTError("Signature verification failed")
        exp = payload.get("exp")
        if exp is not None and int(exp) < int(time.time()):
            raise PyJWTError("Token expired")
        return payload

    jwt_stub.PyJWTError = PyJWTError
    jwt_stub.encode = encode
    jwt_stub.decode = decode
    sys.modules["jwt"] = jwt_stub
    return True


def _install_bcrypt_stub_if_missing() -> bool:
    """bcrypt kurulu değilse yalnızca çevrimdışı testler için SHA-256 tabanlı stub yükler."""
    try:
        import bcrypt as existing_bcrypt

        return bool(getattr(existing_bcrypt, "_is_offline_stub", False))
    except ModuleNotFoundError:
        pass

    bcrypt_stub = types.ModuleType("bcrypt")
    bcrypt_stub._is_offline_stub = True  # type: ignore[attr-defined]

    def gensalt(rounds: int = 12) -> bytes:
        salt_hex = secrets.token_hex(11)
        return f"$2b${rounds:02d}${salt_hex}".encode("utf-8")

    def hashpw(password: bytes, salt: bytes) -> bytes:
        salt_str = salt.decode("utf-8")
        digest = hashlib.sha256(salt + b":" + password).hexdigest()
        return f"{salt_str}${digest}".encode("utf-8")

    def checkpw(password: bytes, hashed: bytes) -> bool:
        try:
            parts = hashed.decode("utf-8").rsplit("$", 1)
            if len(parts) != 2:
                return False
            salt_part, expected_digest = parts
            actual_digest = hashlib.sha256(
                salt_part.encode("utf-8") + b":" + password
            ).hexdigest()
            return hmac.compare_digest(actual_digest, expected_digest)
        except Exception:  # noqa: BLE001
            return False

    bcrypt_stub.gensalt = gensalt
    bcrypt_stub.hashpw = hashpw
    bcrypt_stub.checkpw = checkpw
    sys.modules["bcrypt"] = bcrypt_stub
    return True


IS_JWT_STUBBED = _install_jwt_stub_if_missing()
IS_BCRYPT_STUBBED = _install_bcrypt_stub_if_missing()

# Testlerde Gemini dış ağına çıkılmasını engelle
os.environ.setdefault("GEMINI_API_KEY", "")

from app.core.database import Base  # noqa: E402
import app.models  # noqa: E402, F401


@pytest.fixture()
def db_session() -> Generator[Session, None, None]:
    """Her test için izole bellek içi SQLite veritabanı oturumu üretir."""
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        future=True,
    )
    Base.metadata.create_all(bind=engine)
    TestingSession = sessionmaker(
        bind=engine,
        autocommit=False,
        autoflush=False,
        expire_on_commit=False,
    )
    session = TestingSession()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)
        engine.dispose()

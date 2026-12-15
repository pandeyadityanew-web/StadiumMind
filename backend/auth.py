import base64
import hashlib
import hmac
import json
import secrets
import time
from typing import Any, Dict, List, Optional

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from config import settings
from database.storage import PersistentStorage

security_scheme = HTTPBearer(auto_error=False)


def hash_password(password: str, salt: Optional[str] = None) -> str:
    """Hash a password using PBKDF2-HMAC-SHA256 with a random salt."""
    if salt is None:
        salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000)
    return f"{salt}${dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Constant-time password verification against a stored PBKDF2 hash."""
    try:
        salt, expected_hex = stored_hash.split("$", 1)
    except ValueError:
        return False
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000)
    return hmac.compare_digest(dk.hex(), expected_hex)


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(data: str) -> bytes:
    padding = "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode(data + padding)


def create_access_token(payload: Dict[str, Any], expires_in: Optional[int] = None) -> str:
    """Create a signed HS256 JWT token."""
    ttl = expires_in or settings.jwt_expiry_seconds
    now = int(time.time())
    header = {"alg": "HS256", "typ": "JWT"}
    claims = {
        **payload,
        "iat": now,
        "exp": now + ttl,
    }
    header_b64 = _b64url_encode(json.dumps(header, separators=(",", ":")).encode("utf-8"))
    claims_b64 = _b64url_encode(json.dumps(claims, separators=(",", ":")).encode("utf-8"))
    signing_input = f"{header_b64}.{claims_b64}".encode("ascii")
    sig = hmac.new(settings.jwt_secret.encode("utf-8"), signing_input, hashlib.sha256).digest()
    return f"{header_b64}.{claims_b64}.{_b64url_encode(sig)}"


def decode_access_token(token: str) -> Dict[str, Any]:
    """Verify and decode an HS256 JWT token."""
    try:
        parts = token.split(".")
        if len(parts) != 3:
            raise ValueError("Malformed token")
        header_b64, claims_b64, sig_b64 = parts
        signing_input = f"{header_b64}.{claims_b64}".encode("ascii")
        expected_sig = hmac.new(settings.jwt_secret.encode("utf-8"), signing_input, hashlib.sha256).digest()
        actual_sig = _b64url_decode(sig_b64)
        if not hmac.compare_digest(expected_sig, actual_sig):
            raise ValueError("Invalid signature")
        claims = json.loads(_b64url_decode(claims_b64).decode("utf-8"))
        if int(claims.get("exp", 0)) < int(time.time()):
            raise ValueError("Token expired")
        return claims
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc


DEMO_VIEWER_EMAIL = "viewer@stadiummind.demo"
DEMO_VIEWER_PASSWORD = "StadiumView2026!"


def seed_demo_viewer(storage: PersistentStorage) -> None:
    """
    Seed the public read-only Viewer demo account ONLY when DEMO_MODE=true.
    Idempotent: does not overwrite or duplicate if already present.
    Never seeds admin or operator accounts.
    """
    if not settings.demo_mode:
        return
    existing = storage.get_user(DEMO_VIEWER_EMAIL)
    if existing is None:
        storage.upsert_user(
            username=DEMO_VIEWER_EMAIL,
            password_hash=hash_password(DEMO_VIEWER_PASSWORD),
            role="viewer",
            full_name="StadiumMind Demo Viewer",
        )


def bootstrap_users_from_env(storage: PersistentStorage) -> None:
    """Seed initial admin/operator accounts only from environment variables (never hardcoded)."""
    if settings.bootstrap_admin_user and settings.bootstrap_admin_password:
        storage.upsert_user(
            username=settings.bootstrap_admin_user,
            password_hash=hash_password(settings.bootstrap_admin_password),
            role="admin",
            full_name="Stadium Operations Administrator",
        )
    if settings.bootstrap_operator_user and settings.bootstrap_operator_password:
        storage.upsert_user(
            username=settings.bootstrap_operator_user,
            password_hash=hash_password(settings.bootstrap_operator_password),
            role="operator",
            full_name="Stadium Field Operator",
        )


def get_current_user(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme),
) -> Dict[str, Any]:
    """Extract and validate the authenticated user from the Authorization Bearer header."""
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication credentials were not provided.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    claims = decode_access_token(credentials.credentials)
    request.state.user = claims
    return claims


def require_role(allowed_roles: List[str]):
    """FastAPI dependency enforcing role-based access control."""

    def _dependency(user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
        role = user.get("role", "")
        if role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Role '{role}' is not authorized for this operation. Required: {', '.join(allowed_roles)}.",
            )
        return user

    return _dependency

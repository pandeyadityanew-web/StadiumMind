import os
from typing import List


class Settings:
    """Centralized backend configuration loaded from environment variables."""

    def __init__(self) -> None:
        self.app_env: str = os.getenv("APP_ENV", "development").lower()
        self.demo_mode: bool = os.getenv("DEMO_MODE", "true" if self.app_env != "production" else "false").lower() == "true"
        self.host: str = os.getenv("HOST", "0.0.0.0")
        self.port: int = int(os.getenv("PORT", "8000"))

        # Security & Auth
        raw_secret = os.getenv("STADIUMMIND_JWT_SECRET", "")
        if not raw_secret:
            if self.app_env == "production":
                raise RuntimeError("STADIUMMIND_JWT_SECRET must be set in production environment.")
            # Ephemeral per-process dev secret when not in production
            raw_secret = "dev-ephemeral-secret-change-in-production"
        self.jwt_secret: str = raw_secret
        self.jwt_expiry_seconds: int = int(os.getenv("JWT_EXPIRY_SECONDS", "3600"))

        # CORS
        raw_origins = os.getenv(
            "ALLOWED_ORIGINS",
            "http://localhost:3000,http://127.0.0.1:3000,https://stadium-mind-ruby.vercel.app",
        )
        self.allowed_origins: List[str] = [o.strip() for o in raw_origins.split(",") if o.strip()]

        # Rate Limiting
        self.rate_limit_per_minute: int = int(os.getenv("RATE_LIMIT_PER_MINUTE", "120"))

        # Persistence
        default_db = os.path.join(os.path.dirname(__file__), "data", "stadiummind.db")
        self.db_path: str = os.getenv("STADIUMMIND_DB_PATH", default_db)

        # AI / Gemini
        self.gemini_api_key: str = os.getenv("GEMINI_API_KEY", "")

        # Optional bootstrap credentials from environment (never hardcoded in source)
        self.bootstrap_admin_user: str = os.getenv("STADIUMMIND_ADMIN_USER", "")
        self.bootstrap_admin_password: str = os.getenv("STADIUMMIND_ADMIN_PASSWORD", "")
        self.bootstrap_operator_user: str = os.getenv("STADIUMMIND_OPERATOR_USER", "")
        self.bootstrap_operator_password: str = os.getenv("STADIUMMIND_OPERATOR_PASSWORD", "")


settings = Settings()

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Uygulama ortam değişkenleri ve temel yapılandırma ayarları."""

    app_title: str = "GİB e-Emlak Kurumsal Taşınmaz Platformu API"
    app_version: str = "0.5.0-sec"
    app_env: str = "development"
    database_url: str = (
        "postgresql+psycopg://gib_user:gib_password@localhost:5432/gib_emlak_db"
    )
    cors_origins: str = ""

    # JWT Oturum Güvenliği
    jwt_secret_key: str = "gib-e-emlak-dev-secret-change-in-production-min-32b"
    jwt_expire_minutes: int = 60 * 24 * 7

    # Gerçek E-Posta (SMTP) Ayarları
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from_email: str = ""
    smtp_from_name: str = "GİB e-Emlak Platformu"
    smtp_use_tls: bool = True

    # Ziyaretçi Analitiği ve E-Posta Bildirimi (Resend + Opsiyonel Clarity)
    resend_api_key: str = ""
    analytics_notify_email: str = ""
    analytics_from_email: str = "GİB e-Emlak Analytics <onboarding@resend.dev>"
    analytics_relay_url: str = "https://geosocial-api.onrender.com/api/analytics/session"
    clarity_project_id: str = "zrv4c093wo"

    @property
    def cors_origins_list(self) -> list[str]:
        base = ["http://localhost:5173", "http://127.0.0.1:5173"]
        extra = [
            origin.strip()
            for origin in self.cors_origins.split(",")
            if origin.strip()
        ]
        return list(dict.fromkeys([*base, *extra]))

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()

"""Central settings. Read once from the environment; fail fast on unsafe values."""
import os

from dotenv import load_dotenv

load_dotenv()

INSECURE_DEFAULTS = {"", "change-this-in-production", "change-this-secret-before-production", "your_jwt_secret"}
DEFAULT_ADMIN_PASSWORD = "Admin@12345"


def _bool(name: str, default: bool) -> bool:
    return os.getenv(name, str(default)).strip().lower() in ("1", "true", "yes")


def _int(name: str, default: int) -> int:
    try:
        return int(os.getenv(name, str(default)))
    except ValueError:
        return default


class Settings:
    def __init__(self) -> None:
        self.database_url = os.getenv("DATABASE_URL", "sqlite:///./smart_resource.db")

        self.jwt_secret = os.getenv("JWT_SECRET", "").strip()
        if self.jwt_secret in INSECURE_DEFAULTS or len(self.jwt_secret) < 32:
            raise RuntimeError(
                "JWT_SECRET is missing, a placeholder, or shorter than 32 characters. "
                "Generate one with: python -c \"import secrets; print(secrets.token_urlsafe(48))\""
            )
        self.jwt_algorithm = os.getenv("JWT_ALGORITHM", "HS256")
        self.access_token_minutes = _int("ACCESS_TOKEN_EXPIRE_MINUTES", 30)

        # Used to pseudonymize phone numbers before storage.
        self.phone_hash_secret = os.getenv("PHONE_HASH_SECRET", "").strip() or self.jwt_secret

        origins = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
        self.cors_origins = [o.strip() for o in origins.split(",") if o.strip()]

        self.allow_self_registration = _bool("ALLOW_SELF_REGISTRATION", False)
        self.seed_demo_data = _bool("SEED_DEMO_DATA", False)

        self.bootstrap_admin_email = os.getenv("BOOTSTRAP_ADMIN_EMAIL", "").strip().lower()
        self.bootstrap_admin_password = os.getenv("BOOTSTRAP_ADMIN_PASSWORD", "")
        self.bootstrap_admin_name = os.getenv("BOOTSTRAP_ADMIN_NAME", "Platform Admin")

        self.chatbot_secret = os.getenv("CHATBOT_WEBHOOK_SECRET", "").strip()

        self.twilio_auth_token = os.getenv("TWILIO_AUTH_TOKEN", "").strip()
        self.twilio_enforce_signature = _bool("TWILIO_ENFORCE_SIGNATURE", True)
        self.twilio_allow_unverified = _bool("TWILIO_ALLOW_UNVERIFIED_ON_FAILURE", False)
        self.twilio_webhook_url = os.getenv("TWILIO_WEBHOOK_URL", "").strip()

        # Outbound WhatsApp to volunteers. "log" (default) records messages without sending them,
        # so nothing costs money until you opt in. "twilio" sends through the Twilio REST API.
        self.notify_mode = os.getenv("NOTIFY_MODE", "log").strip().lower()
        self.twilio_account_sid = os.getenv("TWILIO_ACCOUNT_SID", "").strip()
        self.twilio_whatsapp_from = os.getenv("TWILIO_WHATSAPP_FROM", "").strip()  # e.g. whatsapp:+14155238886
        # A volunteer who doesn't answer an offer within this many minutes is skipped and the next one is asked.
        self.offer_timeout_minutes = _int("OFFER_TIMEOUT_MINUTES", 15)
        # How often the background sweep looks for unanswered offers. 0 disables it.
        self.offer_sweep_seconds = _int("OFFER_SWEEP_SECONDS", 60)

        # Requests per minute per client IP on public / auth endpoints.
        self.rate_limit_per_minute = _int("RATE_LIMIT_PER_MINUTE", 20)

        # Default map centre used when a report has no coordinates.
        self.default_latitude = float(os.getenv("DEFAULT_LATITUDE", "19.0760"))
        self.default_longitude = float(os.getenv("DEFAULT_LONGITUDE", "72.8777"))


settings = Settings()

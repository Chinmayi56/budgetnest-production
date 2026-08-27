"""
config.py

Centralized application configuration.
Loads values from environment variables (via a .env file in development)
so that no secrets or environment-specific values are hard-coded.
"""

import os
from dotenv import load_dotenv

# Load variables from a .env file (if present) into the process environment.
# In production, real environment variables should be set directly and this
# call simply becomes a no-op if no .env file exists.
load_dotenv()


def _get_env(name: str, default: str | None = None, required: bool = False) -> str:
    """Small helper to fetch an environment variable with optional validation."""
    value = os.getenv(name, default)
    if required and (value is None or value == ""):
        raise RuntimeError(
            f"Missing required environment variable: '{name}'. "
            f"Check your .env file against .env.example."
        )
    return value


def _get_env_bool(name: str, default: bool) -> bool:
    """
    Boolean env var helper that accepts common truthy spellings
    (true/1/yes/on), not just the literal string "true". Without this,
    a .env value like EMAIL_DEV_CONSOLE_FALLBACK=1 was silently treated
    as false, which could unexpectedly disable the local dev fallback
    and turn a "SMTP not configured" case into a hard 503.
    """
    raw = os.getenv(name)
    if raw is None or raw == "":
        return default
    return raw.strip().lower() in ("true", "1", "yes", "on")


class Settings:
    """
    Application settings, populated once at import time.
    Import `settings` from this module wherever configuration is needed.
    """

    # --- App metadata ---
    APP_NAME: str = "BudgetNest Backend"
    APP_VERSION: str = "0.1.0"

    # --- MongoDB ---
    MONGO_URL: str = _get_env("MONGO_URL", required=True)
    DB_NAME: str = _get_env("DB_NAME", required=True)

    # --- JWT (values loaded now for future auth stage; not used yet) ---
    JWT_SECRET: str = _get_env("JWT_SECRET", required=True)
    JWT_ALGORITHM: str = _get_env("JWT_ALGORITHM", default="HS256")
    JWT_EXPIRE_MINUTES: int = int(_get_env("JWT_EXPIRE_MINUTES", default="60"))

    # --- CORS ---
    # Comma-separated list of allowed origins, e.g.:
    # CORS_ORIGINS=http://localhost:3000,http://localhost:5173
    CORS_ORIGINS: list[str] = [
        origin.strip()
        for origin in _get_env("CORS_ORIGINS", default="http://localhost:3000").split(",")
        if origin.strip()
    ]


# Single shared settings instance used across the application.
settings = Settings()

# SMTP / email OTP settings
Settings.SMTP_HOST = _get_env("SMTP_HOST", default="")
Settings.SMTP_PORT = int(_get_env("SMTP_PORT", default="587"))
Settings.SMTP_USERNAME = _get_env("SMTP_USERNAME", default="")
Settings.SMTP_PASSWORD = _get_env("SMTP_PASSWORD", default="")
Settings.SMTP_FROM_EMAIL = _get_env("SMTP_FROM_EMAIL", default=Settings.SMTP_USERNAME)
Settings.SMTP_FROM_NAME = _get_env("SMTP_FROM_NAME", default="BudgetNest")
Settings.SMTP_USE_TLS = _get_env_bool("SMTP_USE_TLS", default=True)
Settings.OTP_EXPIRE_MINUTES = int(_get_env("OTP_EXPIRE_MINUTES", default="10"))
Settings.OTP_RESEND_COOLDOWN_SECONDS = int(_get_env("OTP_RESEND_COOLDOWN_SECONDS", default="60"))
Settings.OTP_MAX_ATTEMPTS = int(_get_env("OTP_MAX_ATTEMPTS", default="5"))

# Whether SMTP is fully configured. Used at startup to surface a clear,
# early warning (see main.py) instead of letting /auth/send-login-code
# fail mysteriously on first use with a generic 503.
Settings.SMTP_CONFIGURED = bool(
    Settings.SMTP_HOST and Settings.SMTP_USERNAME and Settings.SMTP_PASSWORD
)

# --- Resend (HTTPS email API) settings ---
# Render (and most PaaS hosts) block outbound SMTP ports, so raw smtplib
# connections fail with "Network is unreachable". Resend sends mail over
# a normal HTTPS API call instead, which works fine from Render.
Settings.RESEND_API_KEY = _get_env("RESEND_API_KEY", default="")

# IMPORTANT: there is deliberately NO fallback to Resend's shared
# "onboarding@resend.dev" testing sender here. That address only works
# for emails sent to a Resend account's own verified email address
# ("You can only send testing emails to your own email address" is the
# exact error Resend returns for every other recipient), so defaulting
# to it would silently break sign-in for every real user in production.
# RESEND_FROM_EMAIL must be explicitly set to an address on a domain
# that has been verified at https://resend.com/domains, e.g.:
#   RESEND_FROM_EMAIL=BudgetNest <noreply@yourverifieddomain.com>
Settings.RESEND_FROM_EMAIL = _get_env("RESEND_FROM_EMAIL", default="")

# Guard against the single most common misconfiguration: someone pastes
# the Resend testing address into RESEND_FROM_EMAIL (copied from old
# docs/tutorials) instead of their own verified-domain sender. Treat
# that as "not configured" rather than letting it reach the Resend API
# and fail per-recipient with a confusing error at send time.
Settings.RESEND_FROM_EMAIL_IS_TEST_SENDER = "resend.dev" in Settings.RESEND_FROM_EMAIL.lower()

# Whether Resend is fully configured (this is the production email path).
Settings.RESEND_CONFIGURED = bool(
    Settings.RESEND_API_KEY
    and Settings.RESEND_FROM_EMAIL
    and not Settings.RESEND_FROM_EMAIL_IS_TEST_SENDER
)

# When neither Resend nor SMTP is configured (e.g. local development with
# no mail credentials on hand), fall back to printing the verification
# code to the backend console/log instead of returning a 503 to the
# client. This is what lets "Email Code" sign-in work end-to-end out of
# the box before real credentials are ever set up. It is automatically
# disabled the moment RESEND_API_KEY (or SMTP_HOST/USERNAME/PASSWORD) is
# filled in, and can always be forced off explicitly (e.g. in
# production) via EMAIL_DEV_CONSOLE_FALLBACK=false in the environment.
Settings.EMAIL_DEV_CONSOLE_FALLBACK = (
    _get_env_bool("EMAIL_DEV_CONSOLE_FALLBACK", default=True)
    and not Settings.RESEND_CONFIGURED
    and not Settings.SMTP_CONFIGURED
)

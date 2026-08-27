"""
routes/health.py

Simple health-check endpoint(s). No auth, no business logic —
just confirms the API process is running and reports DB connectivity.
"""

from fastapi import APIRouter

from database import ping_database
from config import settings

router = APIRouter(tags=["Health"])


@router.get("/health")
async def health_check():
    """
    GET /api/health

    Returns a simple JSON payload confirming the BudgetNest backend is
    running, plus a lightweight MongoDB connectivity flag.
    """
    db_connected = await ping_database()

    # Non-secret email provider status — lets you confirm from a browser
    # that Resend/SMTP is actually wired up on THIS deployment, instead
    # of finding out only when a real user hits a 503 on login.
    if settings.RESEND_CONFIGURED:
        email_provider = "resend"
    elif settings.SMTP_CONFIGURED:
        email_provider = "smtp"
    elif settings.EMAIL_DEV_CONSOLE_FALLBACK:
        email_provider = "none (dev console fallback — codes are only logged, not emailed)"
    else:
        email_provider = "none (send-login-code will 503 until RESEND_API_KEY/RESEND_FROM_EMAIL are set)"

    return {
        "status": "ok",
        "service": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "message": "BudgetNest backend is running",
        "database_connected": db_connected,
        "email_provider": email_provider,
    }

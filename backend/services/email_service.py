import asyncio
import logging
import smtplib
from email.message import EmailMessage

import resend

from config import settings

logger = logging.getLogger("budgetnest.email")


def _build_text_and_html(code: str) -> tuple[str, str]:
    text_body = (
        f'Your BudgetNest verification code is {code}. '
        f'It expires in {settings.OTP_EXPIRE_MINUTES} minutes.'
    )
    html_body = (
        f'<html><body><h2>BudgetNest</h2><p>Your verification code is:</p>'
        f'<h1 style="letter-spacing:6px">{code}</h1>'
        f'<p>This code expires in {settings.OTP_EXPIRE_MINUTES} minutes. If you did not '
        f'request it, you can safely ignore this email.</p></body></html>'
    )
    return text_body, html_body


# --- Resend (HTTPS API) -----------------------------------------------------
# This is the production email path. Render (and most PaaS hosts) block
# outbound SMTP ports, so raw smtplib connections fail with
# "[Errno 101] Network is unreachable". Resend sends mail as a normal
# HTTPS request, which works fine from Render.

def _send_via_resend_sync(to_email: str, code: str) -> None:
    resend.api_key = settings.RESEND_API_KEY
    text_body, html_body = _build_text_and_html(code)

    try:
        result = resend.Emails.send({
            "from": settings.RESEND_FROM_EMAIL,
            "to": [to_email],
            "subject": "Your BudgetNest Login Verification Code",
            "text": text_body,
            "html": html_body,
        })
    except Exception as exc:  # resend raises its own exception types on API errors
        message = str(exc)
        # Resend's own "testing mode" restriction has a very specific,
        # recognizable message. Translate it into an actionable one
        # instead of just repeating Resend's wording, since the fix is
        # always the same: verify a domain and point RESEND_FROM_EMAIL
        # at an address on it.
        if "own email address" in message.lower() or "verify a domain" in message.lower():
            raise RuntimeError(
                "Resend is still in testing mode for this sender. Verify a "
                "domain at https://resend.com/domains, then set "
                "RESEND_FROM_EMAIL to an address on that domain (e.g. "
                "'BudgetNest <noreply@yourverifieddomain.com>') and redeploy. "
                f"(Resend said: {message})"
            ) from exc
        raise RuntimeError(f'Could not send email via Resend: {message}') from exc

    # Some resend-py versions return None/empty dict on unexpected
    # responses instead of raising - guard against silently "succeeding".
    if not result or not (isinstance(result, dict) and result.get("id")):
        raise RuntimeError(
            f'Resend did not confirm the email was sent (response: {result!r}).'
        )


# --- SMTP (legacy / optional fallback) --------------------------------------
# Kept only for local development environments where an SMTP provider is
# explicitly configured. This is NOT used in production on Render, since
# outbound SMTP ports are blocked there.

def _build_smtp_message(to_email: str, code: str) -> EmailMessage:
    text_body, html_body = _build_text_and_html(code)
    msg = EmailMessage()
    msg['Subject'] = 'Your BudgetNest Login Verification Code'
    msg['From'] = f'{settings.SMTP_FROM_NAME} <{settings.SMTP_FROM_EMAIL}>'
    msg['To'] = to_email
    msg.set_content(text_body)
    msg.add_alternative(html_body, subtype='html')
    return msg


def _send_via_smtp_sync(to_email: str, code: str) -> None:
    if not settings.SMTP_HOST or not settings.SMTP_USERNAME or not settings.SMTP_PASSWORD:
        raise RuntimeError(
            'SMTP is not configured. Set SMTP_HOST, SMTP_USERNAME and SMTP_PASSWORD.'
        )

    msg = _build_smtp_message(to_email, code)

    try:
        if settings.SMTP_PORT == 465:
            with smtplib.SMTP_SSL(settings.SMTP_HOST, settings.SMTP_PORT, timeout=20) as server:
                server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
                server.send_message(msg)
        else:
            with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=20) as server:
                server.ehlo()
                if settings.SMTP_USE_TLS:
                    server.starttls()
                    server.ehlo()
                server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
                server.send_message(msg)
    except smtplib.SMTPAuthenticationError as exc:
        raise RuntimeError(
            'SMTP authentication failed. If using Gmail, SMTP_PASSWORD must be a '
            '16-character App Password, not your normal account password.'
        ) from exc
    except (smtplib.SMTPException, OSError) as exc:
        raise RuntimeError(f'Could not send email via SMTP: {exc}') from exc


async def send_login_code_email(to_email: str, code: str) -> None:
    """
    Send the login verification code to `to_email`.

    Provider selection, in order:
      1. Resend (HTTPS API) - the production path. Used whenever
         RESEND_API_KEY / RESEND_FROM_EMAIL are configured.
      2. SMTP - legacy fallback, only used if Resend is NOT configured but
         SMTP_HOST/USERNAME/PASSWORD are. Not usable on Render (outbound
         SMTP ports are blocked there), but kept for other hosts/dev use.
      3. Dev console fallback - if neither is configured, the code is
         logged instead of emailed (as long as EMAIL_DEV_CONSOLE_FALLBACK
         is enabled, which is the default). Lets local development work
         without any real email credentials.
    """
    if settings.RESEND_API_KEY and settings.RESEND_FROM_EMAIL_IS_TEST_SENDER:
        # An API key is present but the sender is still Resend's shared
        # testing address, which Resend will only deliver to the
        # account owner's own inbox. Fail clearly instead of either
        # silently dropping to the dev-console fallback (RESEND_API_KEY
        # being set signals real intent to send real email) or letting
        # the Resend API reject it per-recipient.
        raise RuntimeError(
            "RESEND_FROM_EMAIL is set to Resend's shared testing address "
            "(onboarding@resend.dev / *@resend.dev), which Resend only "
            "delivers to your own Resend account email — not to other "
            "users. Verify a domain at https://resend.com/domains and set "
            "RESEND_FROM_EMAIL to a verified address on that domain, e.g. "
            "'BudgetNest <noreply@yourverifieddomain.com>'."
        )

    if settings.RESEND_CONFIGURED:
        await asyncio.to_thread(_send_via_resend_sync, to_email, code)
        return

    if settings.SMTP_CONFIGURED:
        await asyncio.to_thread(_send_via_smtp_sync, to_email, code)
        return

    if settings.EMAIL_DEV_CONSOLE_FALLBACK:
        banner = "=" * 60
        logger.warning(
            "\n%s\nNo email provider configured — printing verification code "
            "instead of emailing it (dev fallback).\n"
            "Recipient: %s\nVerification code: %s\n"
            "Set RESEND_API_KEY / RESEND_FROM_EMAIL in the environment "
            "to send real emails.\n%s",
            banner, to_email, code, banner,
        )
        return

    raise RuntimeError(
        'No email provider is configured. Set RESEND_API_KEY and RESEND_FROM_EMAIL '
        '(or, for local/dev use, SMTP_HOST/USERNAME/PASSWORD).'
    )

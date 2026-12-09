"""One-time account links. The outbox stores no reusable password-reset secret."""
from datetime import UTC, datetime, timedelta
import hashlib
import hmac
from html import escape
from uuid import uuid4

from sqlalchemy import func, select

from app.core.config import settings
from app.models.account_email import AccountEmail
from app.models.mail import MailOutbox


# A link's MAC covers its purpose, expiration, mailbox and database identifier.
# Only the mailer constructs it. The browser receives it in the URL fragment.
def link_token(data):
    signed = "|".join(str(data[key]) for key in ("id", "purpose", "email", "expires"))
    sig = hmac.new(settings.SECRET_KEY.encode(), ("account-email/v1|" + signed).encode(), hashlib.sha256)
    return f"{data['id']}.{sig.hexdigest()}"


def account_mail_allowed(user):
    if user.registration_origin == "test":
        return user.email.lower() in {address.strip().lower() for address in settings.REGISTRATION_TEST_EMAILS}
    return user.registration_origin not in {"seed", "demo"}


RESEND_WINDOW = timedelta(minutes=5)
LIFETIME = {"verify": timedelta(hours=24), "reset": timedelta(minutes=30)}


async def queue_account_email(db, user, purpose, language=None):
    """Queue one link. Returns ``(state, retry_after_seconds)``.

    ``state`` is "queued", "recent" (a link of this purpose went out less than five
    minutes ago, nothing new is sent) or "skipped" (fixture accounts never get mail).
    ``language`` is the reader's current interface language when the request
    comes from a page; otherwise the language chosen at signup is used.
    """
    if not account_mail_allowed(user):
        return "skipped", 0
    now = datetime.now(UTC)
    recent = await db.scalar(select(func.max(AccountEmail.created_at)).where(
        AccountEmail.user_id == user.id, AccountEmail.purpose == purpose,
        AccountEmail.created_at > now - RESEND_WINDOW))
    if recent:
        return "recent", max(1, int((recent + RESEND_WINDOW - now).total_seconds()))
    exp = now + LIFETIME[purpose]
    attribution = user.registration_attribution or {}
    if language not in MAIL_TEXT:
        language = attribution.get("language") if attribution.get("language") in MAIL_TEXT else "en"
    row = AccountEmail(id=uuid4(), purpose=purpose, email=user.email, user_id=user.id, expires_at=exp)
    db.add(row)
    db.add(MailOutbox(kind=purpose, payload={
        "id": str(row.id), "purpose": purpose, "email": user.email, "expires": int(exp.timestamp()),
        "language": language,
        "intent": attribution.get("intent"),
    }))
    return "queued", int(RESEND_WINDOW.total_seconds())


async def pending_verification(db, user):
    """When the newest still-usable confirmation link was sent, and when another may be."""
    now = datetime.now(UTC)
    sent = await db.scalar(select(func.max(AccountEmail.created_at)).where(
        AccountEmail.user_id == user.id, AccountEmail.purpose == "verify",
        AccountEmail.used_at.is_(None), AccountEmail.expires_at > now, AccountEmail.email == user.email))
    retry = max(0, int((sent + RESEND_WINDOW - now).total_seconds())) if sent else 0
    return sent, retry


# Titles double as descriptive link labels in plain-text and HTML messages.
MAIL_TEXT = {
    "en": ("Verify your email address", "Reset your password",
           "Confirm your address using this link within 24 hours.",
           "Use this link within 30 minutes to choose a new password.",
           "If the link doesn’t open, copy the full address into your browser."),
    "fr": ("Vérifiez votre adresse e-mail", "Réinitialisez votre mot de passe",
           "Confirmez votre adresse avec ce lien dans les 24 heures.",
           "Utilisez ce lien dans les 30 minutes pour choisir un nouveau mot de passe.",
           "Si le lien ne s’ouvre pas, copiez l’adresse complète dans votre navigateur."),
    "es": ("Verifica tu correo electrónico", "Restablece tu contraseña",
           "Confirma tu correo con este enlace en las próximas 24 horas.",
           "Abre este enlace en los próximos 30 minutos para elegir una contraseña nueva.",
           "Si no se abre el enlace, copia la dirección completa en tu navegador."),
    "pt": ("Verifique seu e-mail", "Redefina sua senha",
           "Confirme seu e-mail por este link em até 24 horas.",
           "Use este link em até 30 minutos para escolher uma nova senha.",
           "Se o link não abrir, copie o endereço completo para o navegador."),
    "zh": ("验证您的电子邮箱", "重置您的密码",
           "请在 24 小时内打开此链接，确认您的电子邮箱。",
           "请在 30 分钟内打开此链接，设置新密码。",
           "如果链接无法打开，请将下方完整网址复制到浏览器中。"),
}


def render_account_email(message, kind, data):
    lang = data["language"] if data.get("language") in MAIL_TEXT else "en"
    verify, reset, verify_info, reset_info, copy_hint = MAIL_TEXT[lang]
    title, instructions = (verify, verify_info) if kind == "verify" else (reset, reset_info)
    address = settings.BILLING_SITE_URL.rstrip("/") + f"/account-access?lang={lang}&action={kind}"
    intent = data.get("intent")
    if intent in {"work", "project", "executor", "mission", "agent"}:
        address += f"&intent={intent}"
    address += "#" + link_token(data)
    issuer = "TaskMatch · Tauraco SARL · SIREN 879 829 646"
    message["To"] = data["email"]
    message["Subject"] = "TaskMatch | " + title
    message.set_content(f"{issuer}\n\n{title}\n{instructions}\n\n{copy_hint}\n{address}\n")
    url = escape(address, quote=True)
    message.add_alternative(
        f'<!doctype html><html lang="{lang}"><body>'
        f'<p>{issuer}</p><h1>{escape(title)}</h1><p>{escape(instructions)}</p>'
        f'<p><a href="{url}">{escape(title)}</a></p><p>{escape(copy_hint)}</p>'
        f'<p style="overflow-wrap:anywhere;word-break:break-all">{url}</p>'
        '</body></html>', subtype="html")

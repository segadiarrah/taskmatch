"""Deliver a committed outbox row. The SMTP/MTA acknowledgement is recorded separately."""
from __future__ import annotations

import asyncio
import logging
import os
from datetime import UTC, datetime, timedelta
from email import policy
from email.headerregistry import Address
from email.message import EmailMessage
from html import escape
from pathlib import Path
import smtplib
import ssl
import subprocess

from sqlalchemy import delete, func, select
from sqlalchemy.orm import lazyload

from app.core.config import settings
from app.core.database import async_session_factory
from app.models.mail import MailOutbox
from app.models.measurement import MeasurementVisitor
from app.models.user import User
from app.services.measurement import DAYS as CONSENT_DAYS
from app.services.registration import private_mail_id, signup_notice_fields

log = logging.getLogger(__name__)
SIGNUP_TO = "sega@tauraco.ai"
OPT_OUT = {
    "en": "Reply STOP to opt out.",
    "fr": "Répondez STOP pour vous opposer aux prochains envois.",
    "es": "Responde STOP para dejar de recibir mensajes.",
    "pt": "Responda STOP para deixar de receber mensagens.",
    "zh": "回复 STOP 即可退订。",
}


class MailConfigurationError(Exception):
    pass


def _address(value: str | None) -> Address:
    try:
        address = Address(addr_spec=value or "")
        if not address.domain or not address.username:
            raise ValueError
        return address
    except (ValueError, IndexError) as exc:
        raise MailConfigurationError from exc


def build_message(kind: str, payload: dict, sender: str, identifier: str) -> EmailMessage:
    message = EmailMessage(policy=policy.SMTP)
    from_address = _address(sender)
    message["From"] = Address("TaskMatch", from_address.username, from_address.domain)
    # Signup rows deduplicate on the private account UUID. Use a separate stable
    # transport identifier so the account UUID never leaves in mail headers.
    mail_id = private_mail_id("signup-message", identifier) if kind == "signup" else identifier
    message["Message-ID"] = f"<{mail_id}@{from_address.domain}>"
    if kind == "signup":
        message["To"] = SIGNUP_TO
        message["Subject"] = "[TaskMatch] Nouvelle inscription"
        lines = [
            f"Type de compte : {payload['role']}", f"Intention : {payload['intent'] or 'non renseignée'}",
            f"Langue : {payload['language'] or 'non renseignée'}", f"Pays : {payload['country'] or 'non renseigné'}",
            f"Source : {payload['source'] or 'non attribuée'}",
            "Vérification de l’adresse : " + ("confirmée" if payload["verified"] else "en attente"),
        ]
        message.set_content("\n".join(lines))
        message.add_alternative('<html lang="fr"><body>' + "".join(f"<p>{escape(line)}</p>" for line in lines)
                                + "</body></html>", subtype="html")
    elif kind in {"verify", "reset"}:
        from app.services.account_email import render_account_email
        render_account_email(message, kind, payload)
        # The sending domain has no mailbox: a reply must reach the monitored operator inbox.
        message["Reply-To"] = _address(settings.CONTACT_TO)
    elif kind == "worker_review":
        from app.services.auto_review import render_worker_mail
        render_worker_mail(message, payload)
        message["Reply-To"] = _address(settings.CONTACT_TO)
    elif kind == "worker_payout":
        from app.services.bank_payouts import render_mail
        render_mail(message, payload)
        message["Reply-To"] = _address(settings.CONTACT_TO)
    elif kind == "outreach":
        message["To"] = _address(payload["email"])
        message["Subject"] = payload["subject"]
        message["Reply-To"] = _address(settings.CONTACT_TO)
        message["List-Unsubscribe"] = f"<mailto:{settings.CONTACT_TO}?subject=unsubscribe>"
        message.set_content(payload["message"] + "\n\nTaskMatch.ai | " + str(settings.CONTACT_TO)
                            + "\n" + OPT_OUT.get(payload.get("language"), OPT_OUT["en"]))
    elif kind == "alert":
        message["To"] = _address(settings.CONTACT_TO)
        message["Subject"] = "[TaskMatch] " + payload["subject"]
        message.set_content("\n\n".join(payload["lines"]) + "\n")
        message.add_alternative('<html lang="fr"><body>' + "".join(f"<p>{escape(line)}</p>" for line in payload["lines"])
                                + "</body></html>", subtype="html")
    elif kind == "contact":
        message["To"] = _address(settings.CONTACT_TO)
        message["Subject"] = "[TaskMatch] Contact"
        message["Reply-To"] = _address(payload["email"])
        message.set_content(f"Nom : {payload['name']}\nEmail : {payload['email']}\n"
                            f"Objet : {payload['subject']}\n\n{payload['message']}")
    else:
        raise ValueError("Unknown mail kind")
    return message


def check_transport(kind: str) -> str:
    operator_only = (kind in {"contact", "signup", "alert"} and settings.TASKMATCH_OPERATOR_FROM
                     and settings.CONTACT_TO == SIGNUP_TO)
    if settings.TASKMATCH_MAIL_ENABLED and _address(settings.SMTP_FROM).domain.lower() == "taskmatch.ai":
        sender = settings.SMTP_FROM
    elif operator_only:
        sender = str(_address(settings.TASKMATCH_OPERATOR_FROM))
    else:
        raise MailConfigurationError
    if settings.SMTP_SENDMAIL_PATH:
        executable = Path(settings.SMTP_SENDMAIL_PATH)
        if settings.SMTP_HOST or not executable.is_absolute() or not os.access(executable, os.X_OK):
            raise MailConfigurationError
    elif not settings.SMTP_HOST or bool(settings.SMTP_USER) != bool(settings.SMTP_PASSWORD):
        raise MailConfigurationError
    elif not (settings.SMTP_SSL or settings.SMTP_STARTTLS):
        if settings.SMTP_USER or settings.SMTP_HOST not in {"localhost", "127.0.0.1", "::1"}:
            raise MailConfigurationError
    return sender


def contact_transport_available(kind: str = "contact") -> bool:
    try:
        check_transport(kind)
        _address(settings.CONTACT_TO)
    except MailConfigurationError:
        return False
    return True


def deliver(kind: str, payload: dict, identifier: str) -> None:
    sender = check_transport(kind)
    message = build_message(kind, payload, sender, identifier)
    if settings.SMTP_SENDMAIL_PATH:
        subprocess.run([settings.SMTP_SENDMAIL_PATH, "-oi", "-f", sender, "--", str(message["To"])],
                       input=message.as_bytes(), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                       timeout=25, check=True)
        return

    if settings.SMTP_SSL:
        connection = smtplib.SMTP_SSL(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15,
                                      context=ssl.create_default_context())
    else:
        connection = smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15)
    with connection as relay:
        if settings.SMTP_STARTTLS and not settings.SMTP_SSL:
            relay.starttls(context=ssl.create_default_context())
        if settings.SMTP_USER:
            relay.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
        relay.send_message(message)


def _failure_code(exc: Exception) -> str:
    if isinstance(exc, MailConfigurationError):
        return "configuration"
    if isinstance(exc, smtplib.SMTPAuthenticationError):
        return "relay_authentication"
    if isinstance(exc, smtplib.SMTPRecipientsRefused):
        return "relay_recipient"
    if isinstance(exc, (TimeoutError, OSError, subprocess.SubprocessError, smtplib.SMTPException)):
        return "transport"
    return "internal"


# A link that would expire within this margin is not worth delivering.
LINK_DELIVERY_MARGIN = timedelta(minutes=1)


def _link_expired(payload: dict) -> bool:
    try:
        expires = datetime.fromtimestamp(int(payload["expires"]), UTC)
    except (KeyError, TypeError, ValueError, OverflowError, OSError):
        return True
    return expires - LINK_DELIVERY_MARGIN <= datetime.now(UTC)


async def process_one(factory=async_session_factory, transport=deliver) -> bool:
    # PostgreSQL releases this row lock if the worker dies. Multiple workers
    # never process the same row concurrently. An ambiguous SMTP handoff after
    # a crash may repeat the message with the same immutable Message-ID.
    async with factory.begin() as db:
        row = await db.scalar(select(MailOutbox).where(
            MailOutbox.accepted_at.is_(None), MailOutbox.next_attempt_at <= func.now(),
        ).order_by(MailOutbox.next_attempt_at, MailOutbox.id).limit(1).with_for_update(skip_locked=True))
        if row is None:
            return False
        if row.kind in {"verify", "reset"} and _link_expired(row.payload):
            # A late retry would only deliver a dead link; the person can ask for a new one.
            await db.delete(row)
            log.info("mail_expired id=%s kind=%s", row.id, row.kind)
            return True
        outreach = None
        recipient = None
        if row.kind == "signup":
            # Historical rows used the same user key and held raw account details.
            # Rebuild from current state on each attempt, including after withdrawal.
            user = await db.get(User, row.id, options=[lazyload("*")])
            if not user or user.registration_origin != "public" or user.role == "admin":
                await db.delete(row)
                return True
            payload = signup_notice_fields(user)
            if payload["source"]:
                consent = await db.scalar(select(MeasurementVisitor.id).where(
                    MeasurementVisitor.account_id == user.id,
                    MeasurementVisitor.consented_at > datetime.now(UTC) - timedelta(days=CONSENT_DAYS)))
                if not consent:
                    payload["source"] = None
            row.payload = payload
        if row.kind == "outreach":
            from app.models.growth import GrowthCredential
            from app.models.outreach import OutreachMessage, OutreachRecipient
            outreach = await db.get(OutreachMessage, row.id, with_for_update=True)
            recipient = await db.get(OutreachRecipient, outreach.recipient_id, with_for_update=True)
            credential = await db.get(GrowthCredential, outreach.credential_id, with_for_update=True)
            if recipient.suppressed or credential.revoked_at or credential.expires_at <= datetime.now(UTC):
                outreach.state = "suppressed"
                await db.delete(row)
                return True
        row.attempts += 1
        try:
            await asyncio.to_thread(transport, row.kind, row.payload, str(row.id))
        except Exception as exc:
            if outreach and isinstance(exc, smtplib.SMTPRecipientsRefused) and all(
                    500 <= code < 600 for code, _ in exc.recipients.values()):
                recipient.suppressed = "bounced"
                outreach.state = "bounced"
                await db.delete(row)
                return True
            row.last_error = _failure_code(exc)
            seconds = min(3600, 30 * 2 ** min(row.attempts - 1, 7))
            row.next_attempt_at = datetime.now(UTC) + timedelta(seconds=seconds)
            log.warning("mail_deferred id=%s kind=%s reason=%s", row.id, row.kind, row.last_error)
        else:
            if outreach:
                outreach.state = "relay_accepted"
            row.accepted_at = datetime.now(UTC)
            row.last_error = None
            row.payload = {}  # Keep the audit receipt, release the message content.
            log.info("mail_accepted id=%s kind=%s", row.id, row.kind)
        return True


async def run():
    heartbeat = Path("/tmp/taskmatch-mail-heartbeat")
    next_cleanup = datetime.min.replace(tzinfo=UTC)
    while True:
        try:
            now = datetime.now(UTC)
            if now >= next_cleanup:
                async with async_session_factory.begin() as db:
                    await db.execute(delete(MailOutbox).where(MailOutbox.accepted_at < now - timedelta(days=30)))
                next_cleanup = now + timedelta(hours=12)
            worked = await process_one()
            heartbeat.touch()
            if not worked:
                await asyncio.sleep(3)
        except Exception:
            # Never log payloads, SMTP errors or exception strings with DB parameters.
            log.error("mail_worker_database_unavailable")
            await asyncio.sleep(5)


async def main():
    # Profiles and missions are reviewed in this process too: one background service, two loops.
    from app.services import auto_review
    await asyncio.gather(run(), auto_review.run())


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    asyncio.run(main())

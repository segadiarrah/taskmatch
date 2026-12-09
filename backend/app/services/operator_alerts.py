"""Tell the operator about a problem that silently blocks users.

An alert is a row in the mail outbox addressed to the monitored operator
mailbox. It carries no account identifier and no user data, and the same
problem is announced at most once a day.
"""
import hashlib
from datetime import UTC, datetime, timedelta

from sqlalchemy import select

from app.models.mail import MailOutbox


async def queue_operator_alert(db, key: str, subject: str, lines: list[str]) -> bool:
    """Queue the alert unless the same ``key`` was already announced in the last 24 hours."""
    marker = hashlib.sha256(f"operator-alert|{key}".encode()).hexdigest()
    recent = await db.scalar(select(MailOutbox.id).where(
        MailOutbox.kind == "alert", MailOutbox.sender_key == marker,
        MailOutbox.created_at > datetime.now(UTC) - timedelta(hours=24)).limit(1))
    if recent:
        return False
    db.add(MailOutbox(kind="alert", sender_key=marker, payload={"subject": subject[:120], "lines": lines}))
    return True

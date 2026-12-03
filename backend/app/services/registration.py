"""Record public signups and report the current UTC calendar week."""
import hmac
import re
from datetime import UTC, datetime, timedelta

from sqlalchemy import case, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.user import User
from app.schemas.user import SHORT_SOURCE


def public_origin(email: str) -> str:
    domain = email.rsplit("@", 1)[1]
    if (domain in {"example.com", "example.net", "example.org"} or domain.endswith((".test", ".invalid"))
            or email in {address.strip().lower() for address in settings.REGISTRATION_TEST_EMAILS}):
        return "test"
    return "public"


def fixture_access_disabled(user: User) -> bool:
    return settings.ENV == "production" and user.registration_origin in {"seed", "demo", "test"}


# Campaign names on links are public input. Only known channel names and our
# channel-audience-month convention are copied verbatim to an external inbox.
# Other codes remain distinguishable without exposing a visitor's input.
NOTICE_SOURCE = re.compile(
    r"(?:claude|chatgpt|google|linkedin|facebook|instagram|whatsapp|newsletter|"
    r"email|guide|partner|direct|website|organic|referral)"
    r"(?:-(?:clients|developers|agents|workers|executors|projects|human|work|delegation))?"
    r"(?:-20[0-9]{2}-(?:0[1-9]|1[0-2]))?"
)


def private_mail_id(purpose: str, value: str) -> str:
    return hmac.digest(settings.SECRET_KEY.encode(), f"{purpose}|{value}".encode(), "sha256").hex()


def notice_source(fields: dict) -> str | None:
    code = fields.get("src") or fields.get("utm_source")
    if not code:
        return None
    if len(code) <= 64 and SHORT_SOURCE.fullmatch(code) and (
            NOTICE_SOURCE.fullmatch(code) or code in settings.REGISTRATION_CAMPAIGN_CODES):
        return code
    return "campagne-" + private_mail_id("signup-source", code)[:16]


def signup_notice_fields(user: User) -> dict:
    fields = user.registration_attribution or {}
    return {"role": user.role, "intent": fields.get("intent"), "language": fields.get("language"),
            "country": fields.get("country"), "source": notice_source(fields),
            "verified": user.email_verified_at is not None}


async def weekly_registrations(db: AsyncSession) -> dict:
    now = datetime.now(UTC)
    start = (now - timedelta(days=now.weekday())).replace(hour=0, minute=0, second=0, microsecond=0)
    origin = case((User.role == "admin", "admin"), else_=User.registration_origin)
    intent = User.registration_attribution["intent"].astext
    groups = await db.execute(select(origin, User.role, intent, func.count()).where(
        User.created_at >= start, User.created_at < start + timedelta(days=7),
    ).group_by(origin, User.role, intent))
    by_role = dict.fromkeys(("client", "agent_developer"), 0)
    by_intent = dict.fromkeys(("project", "work", "executor", "mission", "agent", "unknown"), 0)
    excluded = dict.fromkeys(("admin", "test", "seed", "demo", "unknown"), 0)
    for source, role, selected_intent, count in groups:
        if source == "public" and role in by_role:
            by_role[role] += count
            by_intent[selected_intent if selected_intent in by_intent else "unknown"] += count
        else:
            excluded[source if source in excluded else "unknown"] += count
    return {"start": start, "end": start + timedelta(days=7), "total": sum(by_role.values()),
            "by_role": by_role, "by_intent": by_intent, "excluded": excluded}

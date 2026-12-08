"""Verified one-time reset and verification with the real account and outbox."""
from email import policy
from email.parser import BytesParser
from html.parser import HTMLParser
from urllib.parse import parse_qs, urlsplit

import pytest
from sqlalchemy import select
from app.core.config import settings
from app.models.mail import MailOutbox
from app.services.mail_worker import build_message
from test_lifecycle_integration import market


@pytest.mark.parametrize("purpose", ["verify", "reset"])
async def test_account_email_one_time_and_session_revocation(market, monkeypatch, purpose):
    monkeypatch.setattr(settings, "TASKMATCH_MAIL_ENABLED", True)
    monkeypatch.setattr(settings, "SMTP_HOST", "localhost")
    monkeypatch.setattr(settings, "SMTP_FROM", "fixture@taskmatch.ai")
    identity = market.users["owner"]
    # The reserved fixture TLD is deliberately rejected by public EmailStr validation.
    async with market.db() as db:
        from app.models.user import User
        store = await db.get(User, identity.id)
        store.email = "account-email@example.com"
        await db.commit()
    body = {"email": "account-email@example.com", "purpose": purpose}
    reply = await market.http.post("/auth/account-email/request", json=body)
    assert reply.status_code == 202
    unknown = await market.http.post("/auth/account-email/request", json={**body, "email":"absent@example.com"})
    assert unknown.json() == reply.json()
    async with market.db() as db:
        row = await db.scalar(select(MailOutbox).where(MailOutbox.kind == purpose))
        message = build_message(purpose, row.payload, "fixture@taskmatch.ai", str(row.id))
        link = next(line for line in message.get_body(("plain",)).get_content().splitlines() if line.startswith("http"))
        token = urlsplit(link).fragment
    request = {"purpose": purpose, "token": token}
    if purpose == "reset":
        request["password"] = "Replacement-long-password-for-test"
    assert (await market.http.post("/auth/account-email/confirm", json=request)).status_code == 200
    assert (await market.http.post("/auth/account-email/confirm", json=request)).status_code == 400
    session = await market.http.get("/auth/me", headers=market.headers["owner"])
    assert session.status_code == (401 if purpose == "reset" else 200)
    if purpose == "reset":
        login = await market.http.post("/auth/login", data={"username":body["email"], "password":request["password"]})
        assert login.status_code == 200
        me = await market.http.get("/auth/me", headers={"Authorization": "Bearer " + login.json()["access_token"]})
        assert me.status_code == 200


class EmailHTML(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []
        self.text = []

    def handle_starttag(self, tag, attrs):
        if tag == "a":
            self.links.append(dict(attrs).get("href"))

    def handle_data(self, data):
        self.text.append(data)


@pytest.mark.parametrize("language", ["en", "fr", "zh", "es", "pt"])
@pytest.mark.parametrize("purpose", ["verify", "reset"])
def test_account_email_readable_after_mime_transport(language, purpose):
    from uuid import uuid4

    payload = {"id": str(uuid4()), "purpose": purpose, "email": "capture@example.org",
               "language": language, "intent": "work", "expires": 2_000_000_000}
    raw = build_message(purpose, payload, "capture@taskmatch.ai", payload["id"]).as_bytes()
    mail = BytesParser(policy=policy.default).parsebytes(raw)
    assert [part.get_content_type() for part in mail.iter_parts()] == ["text/plain", "text/html"]
    plain = mail.get_body(("plain",)).get_content()
    html = EmailHTML()
    html.feed(mail.get_body(("html",)).get_content())
    action = str(mail["Subject"]).split(" | ")[1]
    assert action in plain and action in html.text
    link = next(line for line in plain.splitlines() if line.startswith("http"))
    assert link in html.text and html.links == [link]
    target = urlsplit(link)
    assert target.path == "/account-access"
    assert parse_qs(target.query) == {"lang": [language], "action": [purpose], "intent": ["work"]}
    assert target.fragment.startswith(payload["id"] + ".")


@pytest.mark.parametrize("enabled", [False, True])
async def test_public_account_email_availability_matches_admin_and_request(market, monkeypatch, enabled):
    monkeypatch.setattr(settings, "TASKMATCH_MAIL_ENABLED", enabled)
    monkeypatch.setattr(settings, "SMTP_HOST", "localhost")
    monkeypatch.setattr(settings, "SMTP_FROM", "fixture@taskmatch.ai")
    availability = await market.http.get("/auth/account-email/availability")
    assert availability.status_code == 200 and availability.json() == {"available": enabled}
    assert availability.headers["cache-control"] == "no-store"
    request = await market.http.post("/auth/account-email/request", json={"email": "unused@example.org", "purpose": "reset"})
    assert request.status_code == (202 if enabled else 503)
    release = await market.http.get("/admin/release", headers=market.headers["admin"])
    assert release.json()["account_email_configured"] is enabled
    assert (await market.http.get("/admin/release", headers=market.headers["owner"])).status_code == 403
    activity = await market.http.get("/account/activity", headers=market.headers["owner"])
    assert activity.json()["email_verified"] is False
    assert activity.json()["account_email_configured"] is enabled

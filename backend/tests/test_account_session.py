"""Signed-in account: own profile, password change, confirmation link without retyping."""
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import select

from app.core.config import settings
from app.core.security import hash_password
from app.models.account_email import AccountEmail
from app.models.mail import MailOutbox
from app.models.user import User
from app.services.mail_worker import build_message, process_one
from test_lifecycle_integration import market  # noqa: F401


def mail_on(monkeypatch):
    monkeypatch.setattr(settings, "TASKMATCH_MAIL_ENABLED", True)
    monkeypatch.setattr(settings, "SMTP_HOST", "localhost")
    monkeypatch.setattr(settings, "SMTP_FROM", "support@taskmatch.ai")


async def set_user(market, name, **values):
    async with market.db() as db:
        user = await db.get(User, market.users[name].id)
        for key, value in values.items():
            setattr(user, key, value)
        await db.commit()


async def test_me_exposes_signup_intent_only_to_the_account_itself(market):
    await set_user(market, "owner", registration_attribution={"intent": "work", "language": "fr", "src": "x"})
    me = (await market.http.get("/auth/me", headers=market.headers["owner"])).json()
    assert me["intent"] == "work" and me["email_verified"] is False and me["role"] == "client"
    assert "registration_attribution" not in me and "src" not in str(me)
    listed = (await market.http.get("/users", headers=market.headers["admin"])).json()
    assert all("intent" not in entry and "email_verified" not in entry for entry in listed)
    one = (await market.http.get(f"/users/{market.users['owner'].id}", headers=market.headers["admin"])).json()
    assert "intent" not in one
    # Anything outside the public intents is never echoed.
    await set_user(market, "owner", registration_attribution={"intent": "/admin"})
    assert (await market.http.get("/auth/me", headers=market.headers["owner"])).json()["intent"] is None


async def test_profile_update_strips_and_refuses_a_blank_name(market):
    path = f"/users/{market.users['owner'].id}"
    headers = market.headers["owner"]
    reply = await market.http.put(path, headers=headers, json={"full_name": "  Marie Dupont ", "organization_name": "Ma plume s’en mêle"})
    assert reply.status_code == 200, reply.text
    assert reply.json()["full_name"] == "Marie Dupont" and reply.json()["organization_name"] == "Ma plume s’en mêle"
    for body in ({"full_name": "   "}, {"full_name": None}, {"full_name": "x" * 257}):
        assert (await market.http.put(path, headers=headers, json=body)).status_code == 422
    cleared = await market.http.put(path, headers=headers, json={"organization_name": "  "})
    assert cleared.json()["organization_name"] is None and cleared.json()["full_name"] == "Marie Dupont"
    other = await market.http.put(f"/users/{market.users['stranger'].id}", headers=headers, json={"full_name": "X"})
    assert other.status_code == 403


async def test_password_change_requires_current_password_and_signs_out_other_sessions(market):
    await set_user(market, "owner", hashed_password=hash_password("Original-password-1"))
    old = market.headers["owner"]
    wrong = await market.http.post("/auth/password", headers=old,
                                   json={"current_password": "not-it", "new_password": "Another-password-2"})
    assert wrong.status_code == 400 and wrong.json()["detail"] == "Current password is incorrect"
    same = await market.http.post("/auth/password", headers=old,
                                  json={"current_password": "Original-password-1", "new_password": "Original-password-1"})
    assert same.status_code == 400
    short = await market.http.post("/auth/password", headers=old,
                                   json={"current_password": "Original-password-1", "new_password": "short"})
    assert short.status_code == 422
    assert (await market.http.post("/auth/password", json={"current_password": "a", "new_password": "Another-password-2"})).status_code == 401
    done = await market.http.post("/auth/password", headers=old,
                                  json={"current_password": "Original-password-1", "new_password": "Another-password-2"})
    assert done.status_code == 200, done.text
    assert (await market.http.get("/auth/me", headers=old)).status_code == 401
    fresh = {"Authorization": "Bearer " + done.json()["access_token"]}
    assert (await market.http.get("/auth/me", headers=fresh)).status_code == 200
    login = await market.http.post("/auth/login", data={"username": "owner@example.test", "password": "Another-password-2"})
    assert login.status_code == 200
    refused = await market.http.post("/auth/login", data={"username": "owner@example.test", "password": "Original-password-1"})
    assert refused.status_code == 401


async def test_signed_in_resend_uses_the_account_address_and_reports_the_waiting_window(market, monkeypatch):
    headers = market.headers["owner"]
    monkeypatch.setattr(settings, "TASKMATCH_MAIL_ENABLED", False)
    state = (await market.http.get("/auth/account-email/mine", headers=headers)).json()
    assert state == {"verified": False, "available": False, "sent_at": None, "retry_after": 0}
    assert (await market.http.post("/auth/account-email/mine", headers=headers, json={})).status_code == 503
    assert (await market.http.get("/auth/account-email/mine")).status_code == 401

    mail_on(monkeypatch)
    await set_user(market, "owner", registration_attribution={"language": "en", "intent": "work"})
    first = await market.http.post("/auth/account-email/mine", headers=headers, json={"language": "fr"})
    assert first.status_code == 200, first.text
    assert first.json()["state"] == "sent" and first.json()["sent_at"] and 250 < first.json()["retry_after"] <= 300
    again = (await market.http.post("/auth/account-email/mine", headers=headers, json={"language": "fr"})).json()
    assert again["state"] == "recent" and 0 < again["retry_after"] <= 300
    async with market.db() as db:
        rows = (await db.scalars(select(MailOutbox).where(MailOutbox.kind == "verify"))).all()
        assert len(rows) == 1
        # The current interface language wins over the one chosen at signup.
        assert rows[0].payload["language"] == "fr" and rows[0].payload["email"] == "owner@example.test"
        assert rows[0].payload["intent"] == "work"
    state = (await market.http.get("/auth/account-email/mine", headers=headers)).json()
    assert state["available"] and state["sent_at"] and state["retry_after"] > 0

    await set_user(market, "owner", email_verified_at=datetime.now(UTC))
    done = (await market.http.post("/auth/account-email/mine", headers=headers, json={})).json()
    assert done["state"] == "verified" and done["verified"] is True


async def test_public_request_answers_identically_and_uses_the_page_language(market, monkeypatch):
    mail_on(monkeypatch)
    await set_user(market, "owner", email="page-language@example.com", registration_attribution={"language": "en"})
    body = {"email": "page-language@example.com", "purpose": "reset", "language": "pt"}
    first = await market.http.post("/auth/account-email/request", json=body)
    second = await market.http.post("/auth/account-email/request", json=body)
    unknown = await market.http.post("/auth/account-email/request", json={**body, "email": "nobody@example.com"})
    assert first.json() == second.json() == unknown.json() == {"accepted": True}
    async with market.db() as db:
        rows = (await db.scalars(select(MailOutbox).where(MailOutbox.kind == "reset"))).all()
        assert [row.payload["language"] for row in rows] == ["pt"]
    assert (await market.http.post("/auth/account-email/request", json={**body, "language": "de"})).status_code == 422


@pytest.mark.parametrize("purpose", ["verify", "reset"])
def test_account_mail_replies_reach_the_monitored_mailbox(monkeypatch, purpose):
    monkeypatch.setattr(settings, "CONTACT_TO", "sega@tauraco.ai")
    payload = {"id": "6f1c9a52-8c4c-4f4f-9f7e-3c1a3f1f0a11", "purpose": purpose, "email": "person@example.org",
               "language": "fr", "intent": "work", "expires": 2_000_000_000}
    mail = build_message(purpose, payload, "support@taskmatch.ai", payload["id"])
    assert mail["Reply-To"] == "sega@tauraco.ai"
    assert mail["To"] == "person@example.org" and mail["From"].addresses[0].addr_spec == "support@taskmatch.ai"
    assert "Cc" not in mail and "Bcc" not in mail


async def test_worker_drops_a_link_that_expired_while_waiting_for_a_retry(market, monkeypatch):
    mail_on(monkeypatch)
    headers = market.headers["owner"]
    assert (await market.http.post("/auth/account-email/mine", headers=headers, json={})).status_code == 200
    async with market.db() as db:
        row = await db.scalar(select(MailOutbox).where(MailOutbox.kind == "verify"))
        row.payload = {**row.payload, "expires": int((datetime.now(UTC) - timedelta(seconds=5)).timestamp())}
        await db.commit()
    seen = []
    assert await process_one(market.db, lambda *args: seen.append(args))
    assert seen == []
    async with market.db() as db:
        assert await db.scalar(select(MailOutbox.id).where(MailOutbox.kind == "verify")) is None
        # The link record itself is kept: it is simply never delivered nor usable.
        assert await db.scalar(select(AccountEmail.id)) is not None
    # A link that is still valid is delivered normally.
    await set_user(market, "owner", email_verified_at=None)
    async with market.db() as db:
        for link in (await db.scalars(select(AccountEmail))).all():
            link.created_at = datetime.now(UTC) - timedelta(minutes=10)
        await db.commit()
    assert (await market.http.post("/auth/account-email/mine", headers=headers, json={})).json()["state"] == "sent"
    assert await process_one(market.db, lambda *args: seen.append(args))
    assert [args[0] for args in seen] == ["verify"]


async def test_contact_accepts_typographic_spaces_and_refuses_line_breaks(market, monkeypatch):
    mail_on(monkeypatch)
    payload = {"name": "Marie Dupont", "email": "sender@example.com", "subject": "Question : inscription", "message": "Bonjour"}
    assert (await market.http.post("/contact", json=payload)).status_code == 202
    for subject in ("Ligne Bcc: x@invalid.test", "Tab\tinside", "Bell\x07"):
        reply = await market.http.post("/contact", json={**payload, "subject": subject})
        assert reply.status_code == 422, subject

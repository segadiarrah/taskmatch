"""Client journey regressions: planning failures, uploads, project list, quotes.

Uses the isolated PostgreSQL fixture of the lifecycle suite; nothing reaches a
provider or a payment service.
"""

import io
import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal

import pytest
from sqlalchemy import select

from app.api.v1.endpoints import jobs
from app.models.billing import BillingOperation
from app.models.job import Job
from app.models.payment import PaymentRecord
from app.models.task import Task
from app.services import quote_service
from tests.test_lifecycle_integration import market as market_fixture
from tests.test_lifecycle_integration import planned_job, request

market = market_fixture


@pytest.fixture(autouse=True)
def upload_storage(tmp_path, monkeypatch):
    # Uploaded briefs are written to disk: keep them out of the application's own folder.
    monkeypatch.setattr(jobs, "_UPLOAD_DIR", str(tmp_path))

BRIEF = {
    "title": "Write report",
    "raw_description": "Write a concise report on team process.",
    "budget_min": 1,
    "budget_max": 100,
    "auto_select_enabled": False,
}


def _pricing_down():
    raise quote_service.PricingUnavailable("provider catalog refresh failed")


async def _draft(market, **overrides):
    return await request(market, "POST", "/jobs", expected=201, json={**BRIEF, **overrides})


# --------------------------------------------------------------------------- #
#  #1 — a failed plan never leaves the client on a spinner                     #
# --------------------------------------------------------------------------- #


async def test_failed_pricing_returns_job_to_draft_and_can_be_retried(market, monkeypatch):
    job = await _draft(market)
    working = quote_service.pricing_provider
    monkeypatch.setattr(quote_service, "pricing_provider", _pricing_down)
    await request(market, "POST", f"/jobs/{job['id']}/submit")

    detail = await request(market, "GET", f"/jobs/{job['id']}")
    assert detail["status"] == "draft"
    assert detail["planning_failed"] is True
    assert detail["tasks_count"] == 0
    plan = await request(market, "GET", f"/jobs/{job['id']}/plan")
    assert plan["planning"] is False
    assert plan["planning_failed"] is True
    assert plan["planning_failure_reason"] == "pricing_unavailable"
    quote = await request(market, "GET", f"/jobs/{job['id']}/quote")
    assert quote["pending"] is False and quote["quote"] is None

    # The request can be edited while it is back in draft...
    edited = await request(
        market, "PUT", f"/jobs/{job['id']}", json={"raw_description": "A shorter report on our team process."}
    )
    assert edited["planning_failed"] is True

    # ...and submitted again once pricing works: the failure is cleared.
    monkeypatch.setattr(quote_service, "pricing_provider", working)
    await request(market, "POST", f"/jobs/{job['id']}/submit")
    detail = await request(market, "GET", f"/jobs/{job['id']}")
    assert detail["status"] == "quoted"
    assert detail["planning_failed"] is False
    assert detail["tasks_count"] >= 1


async def test_unexpected_planning_error_is_recorded_too(market, monkeypatch):
    job = await _draft(market)

    async def broken(db, job_id):
        raise RuntimeError("decomposer crashed")

    monkeypatch.setattr(jobs.mcp_service, "decompose_job", broken)
    await request(market, "POST", f"/jobs/{job['id']}/submit")
    plan = await request(market, "GET", f"/jobs/{job['id']}/plan")
    assert plan["planning_failed"] is True
    assert plan["planning_failure_reason"] == "unexpected"
    async with market.db() as db:
        assert await db.scalar(select(Task.id).where(Task.job_id == uuid.UUID(job["id"]))) is None


async def test_lost_planning_run_becomes_a_visible_failure(market, monkeypatch):
    job = await _draft(market)

    async def lost(job_id):
        return None

    monkeypatch.setattr(jobs, "_generate_plan", lost)
    await request(market, "POST", f"/jobs/{job['id']}/submit")
    # Still within the normal planning time: nothing is declared failed.
    assert (await request(market, "GET", f"/jobs/{job['id']}/plan"))["planning"] is True

    async with market.db() as db:
        row = await db.get(Job, uuid.UUID(job["id"]))
        started = datetime.now(timezone.utc) - jobs.PLANNING_STALL_AFTER - timedelta(minutes=1)
        row.metadata_json = {**(row.metadata_json or {}), jobs.PLANNING_STARTED_KEY: started.isoformat()}
        await db.commit()
    detail = await request(market, "GET", f"/jobs/{job['id']}")
    assert detail["status"] == "draft"
    assert detail["planning_failed"] is True


async def test_quote_refresh_reports_pricing_outage_in_client_terms(market, monkeypatch):
    plan = await planned_job(market)
    job_id = plan["job"]["id"]
    await request(market, "POST", f"/jobs/{job_id}/quote/reject", json={"reason": "too much"})
    monkeypatch.setattr(quote_service, "pricing_provider", _pricing_down)
    body = await request(market, "POST", f"/jobs/{job_id}/quote/refresh", expected=503)
    assert body["detail"] == quote_service.PRICING_UNAVAILABLE_PUBLIC
    assert "provider" not in body["detail"]


# --------------------------------------------------------------------------- #
#  #2 — uploads never produce a 500                                            #
# --------------------------------------------------------------------------- #


async def _upload(market, job_id, name, data, expected=200):
    response = await market.http.post(
        f"/jobs/{job_id}/documents",
        headers=market.headers["owner"],
        files=[("files", (name, data, "application/octet-stream"))],
    )
    assert response.status_code == expected, response.text
    return response.json()


async def test_office_formats_are_refused_with_the_accepted_list(market):
    job = await _draft(market)
    for name in ("budget.xlsx", "deck.pptx", "old.doc", "notes.rtf", "sheet.xls"):
        body = await _upload(market, job["id"], name, b"PK\x03\x04\x00\x00binary\x00", expected=415)
        assert body["detail"] == jobs.UNSUPPORTED_DOCUMENT
    async with market.db() as db:
        row = await db.get(Job, uuid.UUID(job["id"]))
        assert not (row.metadata_json or {}).get("documents")
        assert row.raw_description == BRIEF["raw_description"]


async def test_one_bad_file_refuses_the_batch_and_nothing_is_kept(market):
    job = await _draft(market)
    response = await market.http.post(
        f"/jobs/{job['id']}/documents",
        headers=market.headers["owner"],
        files=[
            ("files", ("brief.txt", b"Context for the report.", "text/plain")),
            ("files", ("broken.docx", b"not a zip", "application/octet-stream")),
        ],
    )
    assert response.status_code == 422
    assert response.json()["detail"] == jobs.UNREADABLE_DOCUMENT
    async with market.db() as db:
        row = await db.get(Job, uuid.UUID(job["id"]))
        assert not (row.metadata_json or {}).get("documents")


async def test_text_uploads_are_cleaned_of_nul_bytes_and_decoded(market):
    job = await _draft(market)
    await _upload(market, job["id"], "notes.txt", b"First line\x00 with a stray NUL.")
    await _upload(market, job["id"], "windows.txt", "Données exportées".encode("utf-16"))
    await _upload(market, job["id"], "binary.csv", b"\x00" * 200 + b"a", expected=422)
    async with market.db() as db:
        row = await db.get(Job, uuid.UUID(job["id"]))
        assert "\x00" not in row.raw_description
        assert "First line with a stray NUL." in row.raw_description
        assert "Données exportées" in row.raw_description
        assert len(row.metadata_json["documents"]) == 2
    # The brief is still plannable afterwards (the original incident ended in a 500).
    await request(market, "POST", f"/jobs/{job['id']}/submit")
    assert (await request(market, "GET", f"/jobs/{job['id']}"))["status"] == "quoted"


async def test_docx_text_and_tables_are_ingested(market):
    import docx

    document = docx.Document()
    document.add_paragraph("Scope of the audit")
    table = document.add_table(rows=1, cols=2)
    table.rows[0].cells[0].text = "Deadline"
    table.rows[0].cells[1].text = "March"
    buffer = io.BytesIO()
    document.save(buffer)
    job = await _draft(market)
    result = await _upload(market, job["id"], "scope.docx", buffer.getvalue())
    assert result["documents"][0]["chars"] > 0
    async with market.db() as db:
        row = await db.get(Job, uuid.UUID(job["id"]))
        assert "Scope of the audit" in row.raw_description
        assert "Deadline | March" in row.raw_description


async def test_nul_characters_in_the_brief_never_reach_postgres(market):
    job = await _draft(market, title="Re\x00port", raw_description="Pasted\x00 text")
    assert job["title"] == "Report"
    assert job["raw_description"] == "Pasted text"


# --------------------------------------------------------------------------- #
#  #6, #13 — project list                                                      #
# --------------------------------------------------------------------------- #


async def test_status_filter_is_applied_and_validated(market):
    await planned_job(market)
    await _draft(market, title="Still a draft")
    quoted = await request(market, "GET", "/jobs?status=quoted")
    assert quoted["total"] == 1 and quoted["jobs"][0]["status"] == "quoted"
    several = await request(market, "GET", "/jobs?status=draft,quoted")
    assert several["total"] == 2
    assert (await request(market, "GET", "/jobs?status=completed"))["total"] == 0
    await request(market, "GET", "/jobs?status=pending", expected=422)


async def test_missions_are_not_listed_as_projects_and_are_flagged(market):
    project = await _draft(market, title="A project")
    mission = await _draft(market, title="A mission")
    async with market.db() as db:
        db.add(Task(job_id=uuid.UUID(mission["id"]), title="On-site check", description="Visit",
                    task_type="inspection", priority=1, status="pending",
                    human_contract_json={"budget": {"amount_minor": 1000}}))
        await db.commit()
    listed = await request(market, "GET", "/jobs")
    assert [j["id"] for j in listed["jobs"]] == [project["id"]]
    assert listed["total"] == 1
    assert (await request(market, "GET", f"/jobs/{mission['id']}"))["is_human_task"] is True
    assert (await request(market, "GET", f"/jobs/{project['id']}"))["is_human_task"] is False


# --------------------------------------------------------------------------- #
#  #11, #15 — execution follow-up and the review amount                        #
# --------------------------------------------------------------------------- #


async def test_blocked_execution_is_visible_to_the_client(market):
    plan = await planned_job(market)
    job_id = plan["job"]["id"]
    await request(market, "POST", f"/jobs/{job_id}/quote/accept")
    task_id = plan["tasks"][0]["id"]
    async with market.db() as db:
        ops = list((await db.execute(select(BillingOperation).where(
            BillingOperation.kind == "execute_task", BillingOperation.entity_id == task_id))).scalars())
        if ops:
            for op in ops:
                op.status = "blocked"
                op.last_error = "Provider key revoked (internal detail)"
        else:
            db.add(BillingOperation(key=f"test:{task_id}", kind="execute_task", entity_id=task_id,
                                    status="blocked", payload={"generation": 0},
                                    last_error="Provider key revoked (internal detail)"))
        await db.commit()
    view = await request(market, "GET", f"/jobs/{job_id}/plan")
    assert view["execution"] == "blocked"
    assert view["tasks"][0]["execution"] == "blocked"
    assert "Provider key" not in str(view)


async def test_review_banner_sums_every_task_payment(market):
    plan = await planned_job(market)
    job_id = uuid.UUID(plan["job"]["id"])
    async with market.db() as db:
        for gross in ("30.00", "70.00"):
            db.add(PaymentRecord(job_id=job_id, client_user_id=market.users["owner"].id,
                                 gross_amount=Decimal(gross), platform_fee=Decimal(gross) / 10,
                                 net_amount=Decimal(gross) - Decimal(gross) / 10, currency="EUR",
                                 payment_status="pending", provider="manual"))
        await db.commit()
    payment = (await request(market, "GET", f"/jobs/{job_id}/plan"))["payment"]
    assert payment["gross_amount"] == 100.0
    assert payment["platform_fee"] == 10.0
    assert payment["net_amount"] == 90.0

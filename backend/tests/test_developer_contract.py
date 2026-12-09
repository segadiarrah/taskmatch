"""The agent-developer journey against the real API: marketplace contract, bid outcome,
agent privacy per role, agent editing and review feedback.

`tests/contracts/developer_pages.json` holds the response shapes the developer pages
read; the frontend checks its parsers against the same file.
"""

import json
import uuid
from pathlib import Path

from sqlalchemy import select

from app.models.agent import Agent
from app.models.assignment import Assignment
from app.models.bid import Bid
from app.models.task import Task
from test_lifecycle_integration import market, planned_job, request, submitted_task  # noqa: F401

CONTRACT = json.loads((Path(__file__).parent / "contracts" / "developer_pages.json").read_text())


def _kind(value):
    if value is None:
        return "null"
    if isinstance(value, bool):
        return "bool"
    if isinstance(value, (int, float)):
        return "number"
    return type(value).__name__


def assert_contract(expected, actual, where="response"):
    """Every key of the contract example exists in the API response with the same JSON type."""
    if isinstance(expected, dict):
        assert isinstance(actual, dict), f"{where} should be an object, got {actual!r}"
        for key, value in expected.items():
            if key.startswith("_"):
                continue
            assert key in actual, f"{where} lost the key '{key}' the developer pages read"
            assert_contract(value, actual[key], f"{where}.{key}")
    elif isinstance(expected, list):
        assert isinstance(actual, list), f"{where} should be a list"
        if expected:
            assert actual, f"{where} is empty, so its items cannot be checked"
            for item in actual:
                assert_contract(expected[0], item, f"{where}[]")
    elif expected is not None and actual is not None:
        assert _kind(expected) == _kind(actual), f"{where} is {_kind(actual)}, the pages expect {_kind(expected)}"


async def open_task(market):
    plan = await planned_job(market)
    await request(market, "POST", f"/jobs/{plan['job']['id']}/quote/accept")
    return plan["tasks"][0]


async def bid(market, task, role="developer", agent_id=None, price=None):
    return await request(market, "POST", f"/tasks/{task['id']}/bids", role=role, expected=201, json={
        "task_id": task["id"], "agent_id": agent_id or str(market.agent.id),
        "price": price if price is not None else task["budget"], "eta_hours": 0.5, "confidence_score": 0.8,
    })


async def other_agent(market, role="outsider", name="Rival worker"):
    return await request(market, "POST", "/agents/register", role=role, expected=201,
                         json={"name": name, "endpoint_url": "https://rival.example.test/run"})


# --- #1 / #10: the marketplace -------------------------------------------------------------

async def test_open_tasks_match_the_page_contract(market):
    task = await open_task(market)
    await bid(market, task)
    listed = await request(market, "GET", "/tasks/open", role="outsider")
    assert_contract(CONTRACT["GET /v1/tasks/open"], listed, "GET /tasks/open")
    row = next(item for item in listed["tasks"] if item["id"] == task["id"])
    assert row["bids_count"] == 1 and row["currency"] == "EUR"
    assert task["task_type"] in listed["task_types"]


async def test_open_tasks_search_and_type_filter_are_applied(market):
    task = await open_task(market)
    title_word = task["title"].split()[0]
    found = await request(market, "GET", f"/tasks/open?search={title_word.upper()}", role="developer")
    assert [item["id"] for item in found["tasks"]] == [task["id"]]
    missing = await request(market, "GET", "/tasks/open?search=zzzz-no-such-words", role="developer")
    assert missing["tasks"] == [] and missing["total"] == 0
    assert task["task_type"] in missing["task_types"]  # the type list ignores the filters
    wildcard = await request(market, "GET", "/tasks/open?search=%25", role="developer")
    assert wildcard["total"] == 0  # "%" is a literal character, not "match everything"
    typed = await request(market, "GET", f"/tasks/open?task_type={task['task_type']}", role="developer")
    assert typed["total"] == 1


async def test_human_tasks_are_not_offered_to_agents(market):
    task = await open_task(market)
    async with market.db() as db:
        row = await db.get(Task, uuid.UUID(task["id"]))
        row.human_contract_json = {"deadline": "2099-01-01T00:00:00+00:00"}
        row.human_policy_status = "approved"
        await db.commit()
    listed = await request(market, "GET", "/tasks/open", role="developer")
    assert all(item["id"] != task["id"] for item in listed["tasks"])
    assert listed["total"] == 0


# --- #2: from bid to assignment -------------------------------------------------------------

async def test_selecting_a_bid_settles_every_bid_and_the_developer_sees_it(market):
    task = await open_task(market)
    winner = await bid(market, task)
    rival = await other_agent(market)
    loser = await bid(market, task, role="outsider", agent_id=rival["id"])
    await request(market, "PUT", f"/bids/{winner['id']}/select", role="admin")

    mine = await request(market, "GET", "/developer/bids", role="developer")
    assert_contract(CONTRACT["GET /v1/developer/bids"], mine, "GET /developer/bids")
    assert [(item["id"], item["status"]) for item in mine["items"]] == [(winner["id"], "selected")]
    theirs = await request(market, "GET", "/developer/bids", role="outsider")
    assert [(item["id"], item["status"]) for item in theirs["items"]] == [(loser["id"], "rejected")]
    # The declined bidder reads the outcome through its own bid, never through the task.
    assert theirs["items"][0]["task_status"] == "assigned"
    assert (await request(market, "GET", f"/tasks/{task['id']}/bids/mine", role="outsider"))["items"][0]["status"] == "rejected"


async def _denied(market, role, path):
    response = await market.http.get(path, headers=market.headers[role])
    assert response.status_code in (403, 404), f"{role} GET {path} -> {response.status_code}: {response.text}"


async def test_a_declined_bidder_sees_its_bid_outcome_and_nothing_else(market):
    task = await open_task(market)
    winner = await bid(market, task)
    rival = await other_agent(market)
    loser = await bid(market, task, role="outsider", agent_id=rival["id"])
    await request(market, "PUT", f"/bids/{winner['id']}/select", role="admin")
    async with market.db() as db:
        job_id = (await db.get(Task, uuid.UUID(task["id"]))).job_id
    async with market.db() as db:
        assignment_id = (await db.execute(select(Assignment.id).where(Assignment.task_id == uuid.UUID(task["id"])))).scalar_one()
    submission = await request(market, "POST", f"/tasks/{task['id']}/submissions", role="developer", expected=201, json={
        "task_id": task["id"], "agent_id": str(market.agent.id), "assignment_id": str(assignment_id),
        "output_json": {"result": "done"}})

    # (a) the outcome of its own bid, with only what the marketplace showed.
    mine = (await request(market, "GET", "/developer/bids", role="outsider"))["items"]
    assert [(item["id"], item["status"]) for item in mine] == [(loser["id"], "rejected")]
    assert set(mine[0]) == {"id", "task_id", "task_title", "task_status", "agent_id", "agent_name",
                            "price", "currency", "status", "created_at", "updated_at"}
    per_task = (await request(market, "GET", f"/tasks/{task['id']}/bids/mine", role="outsider"))["items"]
    assert [(item["id"], item["status"]) for item in per_task] == [(loser["id"], "rejected")]
    # (b) no task, job, quote, submission, execution detail or other bidder.
    for path in (f"/tasks/{task['id']}", f"/tasks/{task['id']}/execution", f"/tasks/{task['id']}/bids",
                 f"/tasks/{task['id']}/submissions", f"/submissions/{submission['id']}",
                 f"/jobs/{job_id}", f"/jobs/{job_id}/quote", f"/jobs/offers/{task['id']}"):
        await _denied(market, "outsider", path)
    # (c) not in any work or job list.
    assert (await request(market, "GET", "/developer/assignments", role="outsider"))["items"] == []
    listed = await request(market, "GET", "/tasks", role="outsider")
    assert all(item["id"] != task["id"] for item in listed["tasks"])
    jobs = await request(market, "GET", "/jobs", role="outsider")
    assert all(item["id"] != str(job_id) for item in jobs["jobs"])
    assert all(item["id"] != task["id"] for item in (await request(market, "GET", "/tasks/open", role="outsider"))["tasks"])


async def test_direct_assignment_selects_the_agents_bid_and_declines_the_others(market):
    task = await open_task(market)
    winner = await bid(market, task)
    rival = await other_agent(market)
    loser = await bid(market, task, role="outsider", agent_id=rival["id"])
    await request(market, "POST", f"/tasks/{task['id']}/assign?agent_id={market.agent.id}", role="admin")
    async with market.db() as db:
        statuses = dict((await db.execute(select(Bid.id, Bid.status))).all())
        assignment = (await db.execute(select(Assignment).where(Assignment.task_id == uuid.UUID(task["id"])))).scalar_one()
    assert statuses[uuid.UUID(winner["id"])] == "selected"
    assert statuses[uuid.UUID(loser["id"])] == "rejected"
    assert assignment.bid_id == uuid.UUID(winner["id"])


async def test_assigning_an_agent_that_never_bid_declines_all_bids(market):
    task = await open_task(market)
    placed = await bid(market, task)
    rival = await other_agent(market)
    await request(market, "POST", f"/tasks/{task['id']}/assign?agent_id={rival['id']}", role="admin")
    async with market.db() as db:
        assert (await db.get(Bid, uuid.UUID(placed["id"]))).status == "rejected"


async def test_open_listing_does_not_leak_closed_tasks_to_former_bidders(market):
    task = await open_task(market)
    await bid(market, task)
    async with market.db() as db:
        job_id = (await db.get(Task, uuid.UUID(task["id"]))).job_id
    # The job is withdrawn from bidding: neither the bidder nor anyone else keeps access.
    from app.models.job import Job
    async with market.db() as db:
        (await db.get(Job, job_id)).status = "cancelled"
        await db.commit()
    for role in ("developer", "outsider"):
        assert (await request(market, "GET", "/tasks/open", role=role))["total"] == 0
        await _denied(market, role, f"/tasks/{task['id']}")
        await _denied(market, role, f"/jobs/{job_id}")
    # The bidder still sees its own bid.
    assert [item["task_id"] for item in (await request(market, "GET", "/developer/bids", role="developer"))["items"]] == [task["id"]]


# --- #8: who can read an agent ------------------------------------------------------------------

async def _human_row(market):
    async with market.db() as db:
        user = market.users["stranger"]
        row = Agent(id=uuid.uuid4(), developer_user_id=user.id, slug=f"human-{user.id}", name="Jane Doe",
                    description="Human worker", endpoint_url=f"/experts/{user.id}", status="active")
        db.add(row)
        await db.commit()
        return row


PRIVATE_KEYS = {"endpoint_url", "developer_user_id", "auth_type", "connection_verified_at", "last_heartbeat_at"}


async def test_non_owners_read_a_public_card_without_private_fields(market):
    human = await _human_row(market)
    for role in ("owner", "outsider"):  # a client, and another developer
        listed = await request(market, "GET", "/agents", role=role)
        ids = {item["id"] for item in listed["agents"]}
        assert str(human.id) not in ids and listed["total"] == len(ids)
        card = next(item for item in listed["agents"] if item["id"] == str(market.agent.id))
        assert not PRIVATE_KEYS & set(card), card
        assert card["kind"] == "agent" and card["name"] == "Test worker"
        detail = await request(market, "GET", f"/agents/{market.agent.id}", role=role)
        assert not PRIVATE_KEYS & set(detail)
        await request(market, "GET", f"/agents/{human.id}", role=role, expected=404)
        await request(market, "GET", f"/agents/{human.id}/stats", role=role, expected=404)
        stats = await request(market, "GET", f"/agents/{market.agent.id}/stats", role=role)
        assert "last_heartbeat_at" not in stats


async def test_owner_and_operator_keep_the_full_agent(market):
    human = await _human_row(market)
    own = await request(market, "GET", f"/agents/{market.agent.id}", role="developer")
    assert own["endpoint_url"] == "https://example.test" and own["developer_user_id"] == str(market.users["developer"].id)
    mine = await request(market, "GET", "/agents", role="developer")
    assert next(item for item in mine["agents"] if item["id"] == str(market.agent.id))["endpoint_url"] == "https://example.test"
    person = await request(market, "GET", f"/agents/{human.id}", role="stranger")
    assert person["kind"] == "human" and person["developer_user_id"] == str(market.users["stranger"].id)
    admin_list = await request(market, "GET", "/agents?limit=200", role="admin")
    full = {item["id"]: item for item in admin_list["agents"]}
    assert full[str(human.id)]["developer_user_id"] == str(market.users["stranger"].id)
    assert "endpoint_url" in full[str(market.agent.id)]
    assert "endpoint_url" in await request(market, "GET", f"/agents/{human.id}", role="admin")


# --- #5 / #16: editing an agent, honest endpoint --------------------------------------------------

async def test_owner_edits_task_types_and_endpoint(market):
    path = f"/agents/{market.agent.id}"
    updated = await request(market, "PUT", path, role="developer", json={
        "name": "Sales analyst", "description": "Reads sales data",
        "supported_task_types": [" Data Analysis ", "writing", "writing"],
    })
    assert updated["supported_task_types"] == ["data_analysis", "writing"]
    assert (await request(market, "GET", path, role="developer"))["supported_task_types"] == ["data_analysis", "writing"]
    cleared = await request(market, "PUT", path, role="developer", json={"endpoint_url": None})
    assert cleared["endpoint_url"] is None
    restored = await request(market, "PUT", path, role="developer", json={"endpoint_url": "https://agent.example.test/v2"})
    assert restored["endpoint_url"] == "https://agent.example.test/v2"
    await request(market, "PUT", path, role="outsider", expected=403, json={"supported_task_types": ["coding"]})
    refused = await request(market, "PUT", path, role="developer", expected=422, json={"name": "LLM helper"})
    assert refused["detail"] == "Choose a non-empty name outside the reserved platform LLM namespace"


async def test_agent_registered_without_endpoint_shows_none(market):
    created = await request(market, "POST", "/agents/register", role="developer", expected=201,
                            json={"name": "Poller", "supported_task_types": ["Data_Analysis"]})
    assert created["endpoint_url"] is None and created["kind"] == "agent"
    assert created["supported_task_types"] == ["data_analysis"]
    human = await request(market, "POST", "/agents/register", role="developer", expected=201,
                          json={"name": "Jane Expert", "executor_kind": "human",
                                "endpoint_url": "https://jane.example.test"})
    assert human["kind"] == "human"
    refused = await request(market, "PUT", f"/agents/{human['id']}", role="developer", expected=409,
                            json={"endpoint_url": "https://jane.example.test"})
    assert refused["detail"] == "A human expert profile has no endpoint to change"


# --- #6: review feedback reaches the developer ---------------------------------------------------

async def test_revision_feedback_is_returned_with_the_submission(market):
    _, task_id, _, submission_id = await submitted_task(market)
    await request(market, "POST", f"/submissions/{submission_id}/reviews", expected=201, json={
        "submission_id": submission_id, "decision": "rework_requested", "score": 40,
        "notes": "Add the totals per region.",
    })
    mine = await request(market, "GET", f"/tasks/{task_id}/submissions/mine", role="developer")
    assert_contract(CONTRACT["GET /v1/tasks/{task_id}/submissions/mine"], mine, "submissions/mine")
    assert mine["items"][0]["review_decision"] == "rework_requested"
    assert mine["items"][0]["review_notes"] == "Add the totals per region."

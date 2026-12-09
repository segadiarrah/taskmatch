"""Directory entries require a deliberate owner action; only public copy leaves the DB."""
from sqlalchemy import select

from app.models.agent import Agent
from test_lifecycle_integration import market  # noqa: F401


def listing(**extra):
    return {
        "display_name": "Field Studio", "summary": "Local reporting and remote document review.",
        "expertise": "Research, editing", "country": "FR", "language": "fr", **extra,
    }


async def test_publish_edit_unpublish_and_republish_keep_stable_url(market):
    owner_path = f"/directory/mine/{market.agent.id}"
    assert (await market.http.get("/directory")).json() == {"items": [], "has_more": False}
    assert (await market.http.put(owner_path, headers=market.headers["owner"], json=listing())).status_code == 404
    assert (await market.http.put(owner_path, headers=market.headers["developer"], json=listing(endpoint_url="private"))).status_code == 422
    published = await market.http.put(owner_path, headers=market.headers["developer"], json=listing())
    assert published.status_code == 200, published.text
    profile = published.json()
    assert set(profile) == {"id", "kind", "display_name", "summary", "expertise", "country", "language"}
    path = f"/directory/{profile['id']}"
    assert (await market.http.get(path)).json() == profile
    assert (await market.http.get("/directory?q=editing&country=FR&language=fr&kind=agent")).json()["items"] == [profile]
    assert (await market.http.get("/directory?kind=human")).json()["items"] == []
    assert (await market.http.delete(owner_path, headers=market.headers["outsider"])).status_code == 404
    assert (await market.http.delete(owner_path, headers=market.headers["developer"])).status_code == 204
    assert (await market.http.get(path)).status_code == 404
    again = await market.http.put(owner_path, headers=market.headers["developer"], json=listing(display_name="New public name"))
    assert again.json()["id"] == profile["id"]
    async with market.db() as db:
        agent = await db.scalar(select(Agent).where(Agent.id == market.agent.id))
        agent.status = "inactive"
        await db.commit()
    assert (await market.http.get(path)).status_code == 404


async def test_worker_publishes_public_alias_without_exporting_worker_data(market, monkeypatch):
    from app.core.config import settings
    monkeypatch.setattr(settings, "HUMAN_TASKS_ENABLED", True)
    private = {"country": "FR", "languages": ["fr"], "timezone": "Europe/Paris", "skills": ["research"],
               "available": True, "desired_rate_minor": 1000, "data_consent": True, "service_area": "private-street"}
    profile = await market.http.put("/workers/me", headers=market.headers["owner"], json=private)
    assert profile.status_code == 200, profile.text
    path = f"/directory/mine/{profile.json()['agent_id']}"
    public = await market.http.put(path, headers=market.headers["owner"], json=listing(display_name="Working alias"))
    assert public.status_code == 200, public.text
    assert public.json()["kind"] == "human"
    res = await market.http.get("/directory?kind=human")
    assert len(res.json()["items"]) == 1
    assert "private-street" not in res.text and "desired_rate_minor" not in res.text and "user_id" not in res.text


async def test_anonymous_planning_preview_has_no_private_matches(market):
    result = await market.http.post("/demo/plan", json={"description": "Translate a sample summary for the project."})
    assert result.status_code == 200, result.text
    assert result.json()["tasks"] and all(not task["matched"] for task in result.json()["tasks"])


def test_public_text_is_tidied_instead_of_refused():
    from app.api.v1.endpoints.directory import tidy_public_text

    pasted = "Rédactrice : relecture.\r\n\r\n\r\n\r\nDepuis​ 2015-2024,\t 100 % à distance.  "
    assert tidy_public_text(pasted, multiline=True) == "Rédactrice : relecture.\n\nDepuis 2015-2024, 100 % à distance."
    assert tidy_public_text("  Ma plume\n s'en mêle ", multiline=False) == "Ma plume s'en mêle"


def test_public_text_names_the_contact_detail_it_refuses():
    from app.api.v1.endpoints.directory import public_text_problem

    def kind(text):
        problem = public_text_problem(text)
        return problem[0] if problem else None

    for text in ("Rédactrice de 2015 à 2024", "Période 2015 - 2024.", "3 ans, 12 clients, 450 textes", "Ma plume s'en mêle"):
        assert kind(text) is None, text
    for text in ("moi@example.org", "moi @ example . org", "moi＠example.org", "Compte @maplume"):
        assert kind(text) == "public_text_email", text
    for text in ("Voir https://example.org", "WWW.example.org"):
        assert kind(text) == "public_text_link", text
    # A number stays a number across line breaks and typographic spaces, and a
    # period of years excuses nothing but itself.
    for text in ("06 12 34 56 78", "06\n12\n34\n56\n78", "06 12 34 56 78", "Tel 0612 2015-2024", "2024-2015", "+223 (20) 22-33.44"):
        assert kind(text) == "public_text_phone", text


async def test_refused_public_text_is_reported_per_field(market):
    owner_path = f"/directory/mine/{market.agent.id}"
    multiline = listing(summary="Relecture et réécriture.\r\n\r\nPériode 2015-2024, à distance.")
    saved = await market.http.put(owner_path, headers=market.headers["developer"], json=multiline)
    assert saved.status_code == 200, saved.text
    assert saved.json()["summary"] == "Relecture et réécriture.\n\nPériode 2015-2024, à distance."
    refused = await market.http.put(owner_path, headers=market.headers["developer"], json=listing(
        display_name="A", summary="Appelez le 06\n12\n34\n56\n78", expertise="Rédaction, moi @ example.org"))
    assert refused.status_code == 422
    found = {issue["loc"][-1]: issue["type"] for issue in refused.json()["detail"]}
    assert found == {"display_name": "string_too_short", "summary": "public_text_phone", "expertise": "public_text_email"}

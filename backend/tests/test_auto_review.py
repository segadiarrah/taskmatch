"""Profiles and missions are decided without an operator, and never on stale or unusable answers."""
import json
import uuid
from types import SimpleNamespace

import pytest
from sqlalchemy import select

from app.core.config import settings
from app.models import AuditLog, Job, Quote, Task
from app.models.mail import MailOutbox
from app.services import ai_review, auto_review
from app.services.ai_review import MissionDecision, ReviewUnavailable, WorkerDecision
from test_human_tasks import contract, create, principal, verified_worker
from test_human_tasks import human_enabled as human_enabled
from test_lifecycle_integration import market as market, request

PROFILE = {'country': 'FR', 'languages': ['fr'], 'timezone': 'Europe/Paris', 'service_area': 'Lyon',
           'skills': ['translation', 'visual_inspection', 'writing'], 'available': True, 'data_consent': True}


@pytest.fixture(autouse=True)
def automatic(monkeypatch):
    monkeypatch.setattr(settings, 'AI_REVIEW_ENABLED', True)
    monkeypatch.setattr(settings, 'AI_REVIEW_MISSIONS', True)
    monkeypatch.setattr(settings, 'ANTHROPIC_API_KEY', 'key-one')
    monkeypatch.setattr(settings, 'ANTHROPIC_API_KEY_FALLBACK', None)
    auto_review.forget()
    yield
    auto_review.forget()


def answers(*decisions):
    """A reviewer that gives these answers in turn and keeps what it was shown."""
    queue, shown = list(decisions), []

    async def judge(subject):
        shown.append(subject)
        answer = queue.pop(0)
        if isinstance(answer, Exception):
            raise answer
        return answer, {'model': 'claude-opus-5-5', 'input_tokens': 10, 'output_tokens': 5}
    judge.shown = shown
    return judge


async def never(subject):
    raise AssertionError('Claude was asked although nothing new was to be decided')


def verified(*skills, message=''):
    return WorkerDecision(decision='verified', verified_skills=list(skills), reason='Profil cohérent.',
                          message_to_worker=message)


def changes(message):
    return WorkerDecision(decision='changes_requested', verified_skills=[], reason='Profil incomplet.',
                          message_to_worker=message)


async def outbox(m, kind):
    async with m.db() as db:
        return list((await db.scalars(select(MailOutbox).where(MailOutbox.kind == kind))).all())


async def test_a_new_profile_is_verified_without_an_operator(market):
    saved = await request(market, 'PUT', '/workers/me', json=PROFILE)
    assert saved['verification_status'] == 'pending' and saved['automatic_review'] is True
    assert await outbox(market, 'alert') == []
    judge = answers(verified('writing', message='Pour la traduction, ajoutez une deuxième langue.'))
    assert await auto_review.review_next_worker(market.db, judge) is True
    profile = await request(market, 'GET', '/workers/me')
    assert profile['verification_status'] == 'verified' and profile['attested_skills'] == ['writing']
    # The note says what the skill left out still needs.
    assert profile['verification_note'] == 'Pour la traduction, ajoutez une deuxième langue.'
    owner = market.users['owner']
    shown = json.dumps(judge.shown[0], ensure_ascii=False)
    assert owner.email not in shown and str(owner.id) not in shown and '"owner"' not in shown
    assert judge.shown[0]['message_language'] == 'French'
    assert {s['id']: s['on_site'] for s in judge.shown[0]['declared_skills']} == {
        'translation': False, 'visual_inspection': True, 'writing': False}
    mails = await outbox(market, 'worker_review')
    assert [m.payload for m in mails] == [{'email': owner.email, 'language': 'fr', 'outcome': 'verified'}]
    async with market.db() as db:
        entry = await db.scalar(select(AuditLog).where(AuditLog.action == 'worker.verified'))
    assert entry.actor_type == 'system' and entry.actor_id == 'ai-review'
    assert entry.payload_json['reason'] == 'Profil cohérent.' and entry.payload_json['model'] == 'claude-opus-5-5'
    # Decided once: a second pass has nothing to ask.
    assert await auto_review.review_next_worker(market.db, never) is True
    assert await auto_review.review_next_worker(market.db, never) is False


async def test_requested_changes_are_shown_and_an_unchanged_save_is_not_asked_again(market):
    await request(market, 'PUT', '/workers/me', json=PROFILE)
    await auto_review.review_next_worker(market.db, answers(changes('Décrivez votre expérience de rédaction.')))
    profile = await request(market, 'GET', '/workers/me')
    assert profile['verification_status'] == 'rejected'
    assert profile['verification_note'] == 'Décrivez votre expérience de rédaction.'
    again = await request(market, 'PUT', '/workers/me', json=PROFILE)
    assert again['verification_status'] == 'pending'
    await auto_review.review_next_worker(market.db, never)
    profile = await request(market, 'GET', '/workers/me')
    assert profile['verification_status'] == 'rejected'
    assert profile['verification_note'] == 'Décrivez votre expérience de rédaction.'
    await request(market, 'PUT', '/workers/me', json={**PROFILE, 'languages': ['fr', 'en']})
    await auto_review.review_next_worker(
        market.db, answers(verified('translation', 'visual_inspection', 'writing')))
    profile = await request(market, 'GET', '/workers/me')
    assert profile['verification_status'] == 'verified' and profile['verification_note'] is None
    assert sorted(profile['attested_skills']) == ['translation', 'visual_inspection', 'writing']
    # One message per result: the repeated answer sent nothing.
    assert [m.payload['outcome'] for m in await outbox(market, 'worker_review')] == ['changes', 'verified']


async def test_a_skill_added_later_is_checked_and_nothing_verified_is_withdrawn(market):
    await verified_worker(market)
    base = {**PROFILE, 'skills': ['translation', 'proofreading']}
    saved = await request(market, 'PUT', '/workers/me', role='developer', json=base)
    assert saved['verification_status'] == 'verified' and await outbox(market, 'alert') == []
    judge = answers(changes('Votre profil ne décrit aucun travail de relecture.'))
    await auto_review.review_next_worker(market.db, judge)
    profile = await request(market, 'GET', '/workers/me', role='developer')
    assert profile['verification_status'] == 'verified' and profile['attested_skills'] == ['translation']
    assert profile['verification_note'] == 'Votre profil ne décrit aucun travail de relecture.'
    assert judge.shown[0]['already_verified_skills'] == ['translation']
    # Same content: not asked a second time, however often the queue is read.
    assert await auto_review.review_next_worker(market.db, never) is True
    assert await auto_review.review_next_worker(market.db, never) is False
    auto_review.forget()  # a restarted process reads the audit trail instead of its memory
    assert await auto_review.review_next_worker(market.db, never) is True
    await request(market, 'PUT', '/workers/me', role='developer', json={**base, 'service_area': 'Paris'})
    await auto_review.review_next_worker(market.db, answers(verified('proofreading')))
    profile = await request(market, 'GET', '/workers/me', role='developer')
    assert profile['attested_skills'] == ['translation', 'proofreading']
    assert await outbox(market, 'worker_review') != []


async def test_a_person_decision_stands_until_the_worker_changes_the_profile(market):
    await request(market, 'PUT', '/workers/me', json=PROFILE)
    worker = market.users['owner'].id
    await request(market, 'POST', f'/workers/{worker}/verify', role='admin', json={
        'verification_status': 'pending', 'notes': 'Mis en attente par une personne'})
    assert await auto_review.review_next_worker(market.db, never) is True
    assert (await request(market, 'GET', '/workers/me'))['verification_status'] == 'pending'
    # A person asked for changes and the worker answered: the answer is read automatically.
    await request(market, 'POST', f'/workers/{worker}/verify', role='admin', json={
        'verification_status': 'rejected', 'notes': 'Ajoutez votre zone.'})
    await request(market, 'PUT', '/workers/me', json=PROFILE)
    judge = answers(verified('writing'))
    await auto_review.review_next_worker(market.db, judge)
    assert len(judge.shown) == 1
    assert (await request(market, 'GET', '/workers/me'))['verification_status'] == 'verified'


async def test_an_outage_leaves_the_profile_waiting_and_tells_the_operator(market):
    await request(market, 'PUT', '/workers/me', json=PROFILE)
    assert await auto_review.review_next_worker(market.db, answers(ReviewUnavailable('http_401'))) is False
    assert (await request(market, 'GET', '/workers/me'))['verification_status'] == 'pending'
    alerts = await outbox(market, 'alert')
    assert len(alerts) == 1 and 'interrompue' in alerts[0].payload['subject']
    assert 'http_401' in str(alerts[0].payload) and market.users['owner'].email not in str(alerts[0].payload)
    # The whole loop pauses instead of asking again at once.
    assert await auto_review.run_once(market.db) is False
    auto_review.forget()
    await auto_review.review_next_worker(market.db, answers(verified('writing')))
    assert (await request(market, 'GET', '/workers/me'))['verification_status'] == 'verified'


@pytest.mark.parametrize('answer', [
    WorkerDecision(decision='verified', verified_skills=['inventory_check'], reason='x', message_to_worker=''),
    WorkerDecision(decision='verified', verified_skills=[], reason='x', message_to_worker=''),
    WorkerDecision(decision='changes_requested', verified_skills=[], reason='x', message_to_worker=''),
])
async def test_an_answer_that_cannot_be_applied_decides_nothing(market, answer):
    await request(market, 'PUT', '/workers/me', json=PROFILE)
    assert await auto_review.review_next_worker(market.db, answers(answer)) is False
    profile = await request(market, 'GET', '/workers/me')
    assert profile['verification_status'] == 'pending' and profile['attested_skills'] == []
    # It is tried again later, not in a tight loop.
    assert await auto_review.review_next_worker(market.db, never) is False


async def test_a_profile_changed_while_being_read_is_not_decided_on_what_it_was(market):
    await request(market, 'PUT', '/workers/me', json=PROFILE)

    async def slow(subject):
        await request(market, 'PUT', '/workers/me', json={**PROFILE, 'skills': ['writing']})
        return verified('translation', 'writing'), {}
    await auto_review.review_next_worker(market.db, slow)
    profile = await request(market, 'GET', '/workers/me')
    assert profile['verification_status'] == 'pending' and profile['attested_skills'] == []
    judge = answers(verified('writing'))
    await auto_review.review_next_worker(market.db, judge)
    assert [s['id'] for s in judge.shown[0]['declared_skills']] == ['writing']
    assert (await request(market, 'GET', '/workers/me'))['attested_skills'] == ['writing']


async def test_without_the_automatic_review_an_operator_is_still_told(market, monkeypatch):
    monkeypatch.setattr(settings, 'ANTHROPIC_API_KEY', None)
    saved = await request(market, 'PUT', '/workers/me', json=PROFILE)
    assert saved['automatic_review'] is False and len(await outbox(market, 'alert')) == 1
    assert await auto_review.run_once(market.db) is False
    assert (await request(market, 'GET', '/human-tasks/taxonomy'))['automatic_publication_review'] is False


def test_the_result_is_mailed_in_the_worker_language():
    from app.services.mail_worker import build_message
    mail = build_message('worker_review', {'email': 'ana@example.test', 'language': 'fr', 'outcome': 'changes'},
                         'support@taskmatch.ai', str(uuid.uuid4()))
    assert mail['To'] == 'ana@example.test' and 'une précision à apporter' in mail['Subject']
    text = mail.get_body(('plain',)).get_content()
    # The link opens the worker's space on this deployment's own address, in their language.
    assert settings.BILLING_SITE_URL.rstrip('/') + '/human-tasks?view=work&lang=fr' in text and 'revérifié' in text
    english = build_message('worker_review', {'email': 'ana@example.test', 'language': 'de', 'outcome': 'verified'},
                            'support@taskmatch.ai', str(uuid.uuid4()))
    assert english['Subject'] == 'TaskMatch | Your TaskMatch profile is verified'


async def test_a_mission_is_published_without_an_operator(market):
    assert (await request(market, 'GET', '/human-tasks/taxonomy'))['automatic_publication_review'] is True
    owner = await principal(market)
    mission = await create(market, contract(owner['id']))
    assert mission['policy_status'] == 'pending'
    assert (await request(market, 'GET', f"/human-tasks/{mission['task_id']}"))['publication_review'] == 'automatic'
    judge = answers(MissionDecision(decision='approve', concerns=[], reason='Relecture ordinaire.'))
    assert await auto_review.review_next_mission(market.db, judge) is True
    assert judge.shown[0]['category']['id'] == 'translation_review' and judge.shown[0]['category']['risk'] == 'review'
    assert judge.shown[0]['requester'] == 'person' and judge.shown[0]['budget_eur'] == 11
    async with market.db() as db:
        task = await db.get(Task, uuid.UUID(mission['task_id']))
        job = await db.get(Job, task.job_id)
        quote = await db.scalar(select(Quote).where(Quote.job_id == job.id))
        entry = await db.scalar(select(AuditLog).where(AuditLog.action == 'human_task.policy_approved'))
    assert task.human_policy_status == 'approved' and job.status == 'quoted' and quote.status == 'pending_client'
    assert entry.actor_type == 'system' and entry.payload_json['reason'] == 'Relecture ordinaire.'
    assert await auto_review.review_next_mission(market.db, never) is False
    shown = await request(market, 'GET', f"/human-tasks/{mission['task_id']}")
    assert 'publication_review' not in shown and shown['actions']['can_fund'] is True


async def test_a_doubtful_mission_is_held_for_a_person_and_asked_about_once(market):
    owner = await principal(market)
    mission = await create(market, contract(owner['id'], title='Suivre une personne'))
    hold = MissionDecision(decision='hold', concerns=['non_consensual_surveillance', 'made-up'],
                           reason='La mission vise une personne privée.')
    assert await auto_review.review_next_mission(market.db, answers(hold)) is True
    async with market.db() as db:
        task = await db.get(Task, uuid.UUID(mission['task_id']))
    assert task.human_policy_status == 'pending'
    alerts = await outbox(market, 'alert')
    assert len(alerts) == 1 and 'retenue' in alerts[0].payload['subject']
    assert 'non_consensual_surveillance, unclear' in str(alerts[0].payload)
    assert 'Suivre une personne' not in str(alerts[0].payload)
    assert await auto_review.review_next_mission(market.db, never) is False
    auto_review.forget()
    assert await auto_review.review_next_mission(market.db, never) is True
    listed = await request(market, 'GET', '/worker-portal/missions?view=review', role='admin')
    assert listed['items'][0]['review_hold'] == {
        'concerns': ['non_consensual_surveillance', 'unclear'], 'reason': 'La mission vise une personne privée.'}
    # The client reads that a person is looking at it; only the operator reads why.
    mine = await request(market, 'GET', f"/human-tasks/{mission['task_id']}")
    assert mine['publication_review'] == 'held' and 'review_hold' not in mine
    theirs = await request(market, 'GET', f"/human-tasks/{mission['task_id']}", role='admin')
    assert theirs['review_hold']['reason'] == 'La mission vise une personne privée.'
    # The person has the last word.
    await request(market, 'POST', f"/human-tasks/{mission['task_id']}/publish", role='admin', json={
        'authorizations_verified': True, 'qualifications_verified': True, 'notes': 'Checked with the client'})


class FakeClaude:
    """Stands in for the SDK client: records each request and plays a script."""
    script: list = []
    calls: list = []

    def __init__(self, *, api_key, timeout):
        self.key = api_key
        self.beta = SimpleNamespace(messages=SimpleNamespace(create=self.create))

    async def __aenter__(self):
        return self

    async def __aexit__(self, *error):
        return False

    async def create(self, **body):
        FakeClaude.calls.append((self.key, body))
        outcome = FakeClaude.script.pop(0)
        if isinstance(outcome, Exception):
            raise outcome
        return outcome


def reply(text, stop_reason='end_turn'):
    return SimpleNamespace(stop_reason=stop_reason, model='claude-opus-5-5',
                           content=[SimpleNamespace(type='thinking'), SimpleNamespace(type='text', text=text)],
                           usage=SimpleNamespace(input_tokens=1500, output_tokens=120))


def refused(error, status):
    import httpx2
    response = httpx2.Response(status, request=httpx2.Request('POST', 'https://api.anthropic.com/v1/messages'))
    return error('refused', response=response, body=None)


@pytest.fixture
def claude(monkeypatch):
    import anthropic
    monkeypatch.setattr(anthropic, 'AsyncAnthropic', FakeClaude)
    monkeypatch.setattr(settings, 'ANTHROPIC_API_KEY_FALLBACK', 'key-two')
    FakeClaude.script, FakeClaude.calls = [], []
    return FakeClaude


GOOD = json.dumps({'decision': 'verified', 'verified_skills': ['writing'], 'reason': 'ok', 'message_to_worker': ''})


async def test_the_question_goes_to_claude_opus_with_a_fixed_answer_format(claude):
    claude.script = [reply(GOOD)]
    decision, usage = await ai_review.worker_decision({'country': 'FR'})
    assert decision.verified_skills == ['writing']
    assert usage == {'model': 'claude-opus-5-5', 'input_tokens': 1500, 'output_tokens': 120}
    key, body = claude.calls[0]
    assert key == 'key-one' and body['model'] == 'claude-opus-5-5'
    assert body['output_config']['effort'] == 'high'
    assert body['output_config']['format'] == {'type': 'json_schema', 'schema': ai_review.WORKER_SCHEMA}
    assert body['betas'] == ['server-side-fallback-2026-07-01'] and body['fallbacks'] == 'default'
    assert 'thinking' not in body and 'temperature' not in body
    assert json.loads(body['messages'][0]['content']) == {'country': 'FR'}


async def test_the_spare_key_is_used_when_the_first_is_rejected(claude):
    import anthropic
    claude.script = [refused(anthropic.AuthenticationError, 401), reply(GOOD)]
    await ai_review.worker_decision({})
    assert [key for key, _ in claude.calls] == ['key-one', 'key-two']
    claude.script = [refused(anthropic.RateLimitError, 429), refused(anthropic.PermissionDeniedError, 403)]
    with pytest.raises(ReviewUnavailable) as failure:
        await ai_review.worker_decision({})
    assert failure.value.code == 'http_403'


@pytest.mark.parametrize('answer, code', [
    (reply('', 'refusal'), 'refusal'),
    (reply(GOOD[:40], 'max_tokens'), 'stopped_max_tokens'),
    (reply('not json'), 'unreadable_answer'),
    (reply('[]'), 'unreadable_answer'),
    (reply(json.dumps({'decision': 'maybe', 'verified_skills': [], 'reason': '', 'message_to_worker': ''})),
     'invalid_answer'),
])
async def test_an_unusable_reply_is_never_turned_into_a_decision(claude, answer, code):
    claude.script = [answer]
    with pytest.raises(ReviewUnavailable) as failure:
        await ai_review.worker_decision({})
    assert failure.value.code == code and len(claude.calls) == 1


async def test_without_a_key_nothing_is_sent(claude, monkeypatch):
    monkeypatch.setattr(settings, 'ANTHROPIC_API_KEY', None)
    monkeypatch.setattr(settings, 'ANTHROPIC_API_KEY_FALLBACK', None)
    assert ai_review.enabled() is False
    with pytest.raises(ReviewUnavailable) as failure:
        await ai_review.mission_decision({})
    assert failure.value.code == 'not_configured' and claude.calls == []

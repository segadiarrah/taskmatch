"""Worker profiles and missions are decided by Claude instead of waiting for an operator.

The loop runs beside the mail worker. Nothing is locked while Claude answers: the
answer is applied only if what was read is still what is stored. Each decision's
audit entry carries a digest of what was read, so the same content is never asked
about twice, and a person's decision stands until the worker changes the profile.
"""
from __future__ import annotations

import asyncio
import hashlib
import json
import logging
from datetime import UTC, datetime, timedelta
from html import escape

from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy import and_, func, or_, select, text
from sqlalchemy.orm import lazyload

from app.core.config import settings
from app.core.database import async_session_factory
from app.middleware.audit import log_audit
from app.models import AuditLog, Job, Task, User
from app.models.directory import DirectoryProfile
from app.models.human import WorkerProfile
from app.models.mail import MailOutbox
from app.schemas.human import HumanTaskContract
from app.services import ai_review, human_tasks
from app.services.account_email import MAIL_TEXT, account_mail_allowed
from app.services.ai_review import REVIEWER, ReviewUnavailable
from app.services.operator_alerts import queue_operator_alert
from app.services.task_access import lock_job

log = logging.getLogger(__name__)

REVIEW_URL = 'https://taskmatch.ai/human-tasks?view=review'
DAILY_REVIEWS = 8  # questions asked about one profile in 24 hours
# The answer itself was unusable: asking again at once would give the same result.
ITEM_FAILURES = {'refusal', 'invalid_answer', 'unreadable_answer', 'bad_request'}
KEY_FAILURES = {'not_configured', 'http_401', 'http_403', 'out_of_credit'}
REQUESTERS = {'HUMAN_REQUESTER': 'person', 'ORGANIZATION_REQUESTER': 'organisation', 'AGENT_REQUESTER': 'ai_agent'}
CONCERNS = {*ai_review.PROHIBITED, 'category_mismatch', 'regulated_profession', 'acting_for_someone', 'unclear'}

# A verified profile is looked at again only for skills declared since.
UNVERIFIED_SKILL = text(
    "EXISTS (SELECT 1 FROM json_array_elements_text(CASE WHEN json_typeof(human_workers.profile -> 'skills') = 'array' "
    "THEN human_workers.profile -> 'skills' ELSE '[]'::json END) AS declared(skill) "
    "WHERE declared.skill NOT IN (SELECT json_array_elements_text(CASE WHEN json_typeof(human_workers.attested_skills) "
    "= 'array' THEN human_workers.attested_skills ELSE '[]'::json END)))")

# What this process already settled, so that a quiet queue costs one query per pass.
_seen: dict[tuple, tuple] = {}
_retry: dict[tuple, datetime] = {}
_failures: dict[tuple, int] = {}
_outage = {'count': 0, 'until': datetime.min.replace(tzinfo=UTC)}


def forget():
    _seen.clear()
    _retry.clear()
    _failures.clear()
    _outage.update(count=0, until=datetime.min.replace(tzinfo=UTC))


def active() -> bool:
    return bool(settings.HUMAN_TASKS_ENABLED and ai_review.enabled())


def missions_active() -> bool:
    return active() and settings.AI_REVIEW_MISSIONS


def _digest(value) -> str:
    canonical = json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(',', ':'))
    return hashlib.sha256(canonical.encode()).hexdigest()


def _label(category_id: str | None) -> str:
    category = human_tasks.CATEGORIES.get(category_id) or {}
    return (category.get('labels') or {}).get('en') or str(category_id)


def _skill(skill: str) -> dict:
    categories = [c for c in human_tasks.CATEGORIES.values() if skill in c.get('required_capabilities', [c['id']])]
    return {'id': skill, 'label': _label(categories[0]['id']) if categories else skill,
            'on_site': any(c['execution_mode'] != 'remote' for c in categories)}


def worker_content(profile: dict, card) -> dict:
    """What a decision rests on. The account name and contact details are never part of it."""
    return {
        'country': profile.get('country'),
        'languages': sorted(profile.get('languages') or []),
        'service_area': profile.get('service_area') or '',
        'declared_skills': [_skill(skill) for skill in sorted(profile.get('skills') or [])],
        'public_card': {'summary': card.summary, 'expertise': card.expertise} if card else None,
    }


async def _card(db, p):
    return await db.scalar(select(DirectoryProfile).where(DirectoryProfile.agent_id == p.agent_id))


async def worker_digest(db, p) -> str:
    return _digest(worker_content(p.profile or {}, await _card(db, p)))


async def last_decision(db, user_id) -> dict | None:
    entry = await db.scalar(select(AuditLog).where(
        AuditLog.action == 'worker.verified', AuditLog.entity_type == 'worker',
        AuditLog.entity_id == str(user_id)).order_by(AuditLog.created_at.desc()).limit(1))
    return (entry.payload_json or {}) if entry else None


def _language(user, profile: dict) -> str:
    chosen = (user.registration_attribution or {}).get('language') if user else None
    for candidate in (chosen, *(profile.get('languages') or [])):
        code = str(candidate or '')[:2].lower()
        if code in ai_review.MESSAGE_LANGUAGES:
            return code
    return 'en'


def _granted(decision, declared: list[str]) -> list[str] | None:
    """The declared skills Claude verified, or ``None`` when the answer cannot be applied."""
    granted = [skill for skill in declared if skill in set(decision.verified_skills)]
    if decision.decision == 'verified' and not granted:
        return None
    if decision.decision == 'changes_requested' and len(decision.message_to_worker.strip()) < 5:
        return None
    return granted


WORKER_MAIL = {
    'en': {'verified': ('Your TaskMatch profile is verified',
                        'Your worker profile has been checked and verified. Open your space to see your verified '
                        'skills and what is left to do before you can accept a paid mission.'),
           'changes': ('Your TaskMatch profile needs a change',
                       'Your worker profile could not be verified yet. Your space says exactly what to change. '
                       'Save your profile afterwards: it is checked again right away.')},
    'fr': {'verified': ('Votre profil TaskMatch est vérifié',
                        'Votre profil de prestataire a été contrôlé et vérifié. Ouvrez votre espace pour voir vos '
                        'compétences vérifiées et ce qu’il vous reste à faire avant d’accepter une mission payée.'),
           'changes': ('Votre profil TaskMatch : une précision à apporter',
                       'Votre profil de prestataire n’a pas encore pu être vérifié. Votre espace indique précisément '
                       'ce qu’il faut modifier. Enregistrez ensuite votre profil : il est revérifié aussitôt.')},
    'es': {'verified': ('Tu perfil de TaskMatch está verificado',
                        'Tu perfil de profesional ha sido revisado y verificado. Abre tu espacio para ver tus '
                        'competencias verificadas y lo que falta antes de aceptar una misión pagada.'),
           'changes': ('Tu perfil de TaskMatch necesita un cambio',
                       'Tu perfil de profesional todavía no se ha podido verificar. Tu espacio indica exactamente qué '
                       'cambiar. Después guarda tu perfil: se vuelve a verificar enseguida.')},
    'pt': {'verified': ('O seu perfil TaskMatch está verificado',
                        'O seu perfil de prestador foi analisado e verificado. Abra o seu espaço para ver as '
                        'competências verificadas e o que falta antes de aceitar uma missão paga.'),
           'changes': ('O seu perfil TaskMatch precisa de uma alteração',
                       'O seu perfil de prestador ainda não pôde ser verificado. O seu espaço indica exatamente o que '
                       'alterar. Depois guarde o perfil: ele é verificado novamente de imediato.')},
    'zh': {'verified': ('您的 TaskMatch 个人资料已通过验证',
                        '您的服务者资料已审核并通过验证。请打开您的空间，查看已验证的技能，以及在接受付费任务前还需完成的事项。'),
           'changes': ('您的 TaskMatch 个人资料需要修改',
                       '您的服务者资料暂时未能通过验证。您的空间中说明了需要修改的内容。修改后请保存资料，系统会立即重新验证。')},
}


def render_worker_mail(message, data: dict) -> None:
    lang = data['language'] if data.get('language') in WORKER_MAIL else 'en'
    title, body = WORKER_MAIL[lang]['changes' if data.get('outcome') == 'changes' else 'verified']
    copy_hint = MAIL_TEXT[lang][4]
    address = settings.BILLING_SITE_URL.rstrip('/') + f'/human-tasks?view=work&lang={lang}'
    issuer = 'TaskMatch · Tauraco SARL · SIREN 879 829 646'
    message['To'] = data['email']
    message['Subject'] = 'TaskMatch | ' + title
    message.set_content(f'{issuer}\n\n{title}\n{body}\n\n{copy_hint}\n{address}\n')
    url = escape(address, quote=True)
    message.add_alternative(
        f'<!doctype html><html lang="{lang}"><body>'
        f'<p>{issuer}</p><h1>{escape(title)}</h1><p>{escape(body)}</p>'
        f'<p><a href="{url}">{escape(title)}</a></p><p>{escape(copy_hint)}</p>'
        f'<p style="overflow-wrap:anywhere;word-break:break-all">{url}</p>'
        '</body></html>', subtype='html')


async def _apply_worker(db, p, user, decision, granted, digest, usage, last) -> None:
    status = p.verification_status or 'pending'
    if status == 'verified':
        # What a person or an earlier review verified is never withdrawn here: skills are only added.
        attested = list(dict.fromkeys([*(p.attested_skills or []), *granted]))
    elif decision.decision == 'verified':
        status, attested = 'verified', granted
    else:
        status, attested = 'rejected', []
    p.verification_status, p.attested_skills = status, attested
    await log_audit(db, actor_type='system', actor_id=REVIEWER, action='worker.verified',
                    entity_type='worker', entity_id=str(p.user_id), payload={
                        'verification_status': status, 'attested_skills': attested,
                        'notes': decision.message_to_worker.strip()[:2000], 'reviewer': REVIEWER,
                        'reason': decision.reason.strip()[:1200], 'digest': digest, **usage})
    before = (last.get('verification_status'), sorted(last.get('attested_skills') or [])) if last else None
    if before != (status, sorted(attested)) and user and account_mail_allowed(user):
        # One message per result. The worker reads the details in their space, never in the mail.
        db.add(MailOutbox(kind='worker_review', payload={
            'email': user.email, 'language': _language(user, p.profile or {}),
            'outcome': 'verified' if status == 'verified' else 'changes'}))


async def _unavailable(factory, key: tuple, code: str) -> bool:
    """No decision this time: wait, and tell the operator only when waiting will not fix it."""
    now = datetime.now(UTC)
    kind, identifier = key
    log.warning('auto_review_unavailable kind=%s code=%s', kind, code)
    if code in ITEM_FAILURES or code.startswith('stopped_'):
        attempts = _failures[key] = _failures.get(key, 0) + 1
        _retry[key] = now + min(timedelta(hours=6), timedelta(minutes=10 * 2 ** (attempts - 1)))
        if attempts >= 2:
            what = 'Un profil de prestataire' if kind == 'worker' else 'Une mission'
            async with factory.begin() as db:
                await queue_operator_alert(db, f'auto-review-item:{kind}:{identifier}',
                                           what + ' n’a pas pu être vérifié automatiquement', [
                    what + f' reste en attente : la vérification automatique n’a pas pu conclure (code : {code}).',
                    'Un nouvel essai est fait régulièrement. D’ici là, une personne peut décider à sa place.',
                    f'À faire : ouvrir {REVIEW_URL} et traiter l’élément en attente.'])
        return False
    _outage['count'] += 1
    _outage['until'] = now + timedelta(seconds=min(900, 30 * 2 ** (_outage['count'] - 1)))
    if _outage['count'] >= 4 or code in KEY_FAILURES:
        async with factory.begin() as db:
            await queue_operator_alert(db, 'auto-review-outage:' + now.date().isoformat(),
                                       'La vérification automatique est interrompue', [
                f'La vérification automatique des profils et des missions ne répond plus (code : {code}).',
                'Les profils et les missions restent en attente et sont traités dès le retour du service.',
                'Codes http_401, http_403 ou out_of_credit : la clé Anthropic du serveur est refusée ou sans crédit.',
                f'En attendant, la vérification manuelle reste possible : {REVIEW_URL}.'])
    return False


def _settled(key: tuple) -> None:
    _failures.pop(key, None)
    _retry.pop(key, None)
    _outage.update(count=0, until=datetime.min.replace(tzinfo=UTC))


def _first(rows, kind: str, now: datetime):
    for identifier, *stamp in rows:
        key = (kind, identifier)
        if _seen.get(key) != tuple(stamp) and _retry.get(key, now) <= now:
            return key, tuple(stamp)
    return None


async def review_next_worker(factory=async_session_factory, judge=None) -> bool:
    """Decide one waiting profile. True when the queue should be read again at once."""
    judge = judge or ai_review.worker_decision
    now = datetime.now(UTC)
    async with factory() as db:
        status_column = func.coalesce(WorkerProfile.verification_status, 'pending')
        found = _first((await db.execute(
            select(WorkerProfile.user_id, WorkerProfile.updated_at, DirectoryProfile.updated_at)
            .outerjoin(DirectoryProfile, DirectoryProfile.agent_id == WorkerProfile.agent_id)
            .where(WorkerProfile.data_consent.is_(True),
                   or_(status_column == 'pending', and_(status_column == 'verified', UNVERIFIED_SKILL)))
            .order_by(WorkerProfile.updated_at, WorkerProfile.user_id))).all(), 'worker', now)
        if not found:
            return False
        key, stamp = found
        p = await db.get(WorkerProfile, key[1])
        user = await db.get(User, key[1], options=[lazyload('*')])
        profile = p.profile or {}
        status = p.verification_status or 'pending'
        declared = list(profile.get('skills') or [])
        content = worker_content(profile, await _card(db, p))
        digest = _digest(content)
        last = await last_decision(db, p.user_id)
        same = bool(last) and last.get('digest') == digest
        if same and (status == 'verified' or last.get('verification_status') == 'pending'):
            # Already answered for this content, or put on hold by a person.
            _seen[key] = stamp
            return True
        repeat = same and last.get('reviewer') == REVIEWER
        if not repeat:
            asked = await db.scalar(select(func.count(AuditLog.id)).where(
                AuditLog.action == 'worker.verified', AuditLog.entity_type == 'worker',
                AuditLog.entity_id == str(p.user_id), AuditLog.actor_id == REVIEWER,
                AuditLog.created_at > now - timedelta(hours=24)))
            if asked >= DAILY_REVIEWS:
                _retry[key] = now + timedelta(hours=1)
                return True
        subject = {'message_language': ai_review.MESSAGE_LANGUAGES[_language(user, profile)], **content,
                   'already_verified_skills': sorted(set(p.attested_skills or []) & set(declared))}
    if repeat:
        # Saved again without a change: the same answer, without asking a second time.
        decision = ai_review.WorkerDecision(
            decision='verified' if last.get('verification_status') == 'verified' else 'changes_requested',
            verified_skills=last.get('attested_skills') or [], reason=last.get('reason') or '',
            message_to_worker=last.get('notes') or '')
        usage = {'repeated': True}
    else:
        try:
            decision, usage = await judge(subject)
        except ReviewUnavailable as exc:
            return await _unavailable(factory, key, exc.code)
    granted = _granted(decision, declared)
    if granted is None:
        return await _unavailable(factory, key, 'invalid_answer')
    async with factory.begin() as db:
        p = await db.scalar(select(WorkerProfile).where(WorkerProfile.user_id == key[1]).with_for_update())
        if (p and p.data_consent and (p.verification_status or 'pending') == status
                and await worker_digest(db, p) == digest):
            await _apply_worker(db, p, user, decision, granted, digest, usage, last)
            log.info('auto_review_worker decision=%s skills=%s', decision.decision, len(granted))
        # Otherwise the profile changed while Claude was reading: the next pass reads it again.
    _settled(key)
    return True


def mission_content(contract: dict) -> dict:
    budget = (contract.get('budget') or {}).get('amount_minor')
    return {
        'title': contract.get('title'), 'objective': contract.get('objective'),
        'instructions': contract.get('instructions'),
        'category': {'id': contract.get('task_category'), 'label': _label(contract.get('task_category')),
                     'risk': (human_tasks.CATEGORIES.get(contract.get('task_category')) or {}).get('risk')},
        'execution_mode': contract.get('execution_mode'),
        'required_capabilities': contract.get('required_capabilities'),
        'language': contract.get('language'), 'location': contract.get('location'),
        'service_area': contract.get('service_area'), 'deadline': contract.get('deadline'),
        'expected_duration_minutes': contract.get('expected_duration'),
        'budget_eur': budget / 100 if isinstance(budget, int) else None,
        'evidence_requirements': contract.get('evidence_requirements'),
        'authorizations_declared_by_client': contract.get('authorizations'),
        'requester': REQUESTERS.get(contract.get('requester_type'), 'person'),
    }


async def held_missions(db, task_ids) -> dict[str, dict]:
    """The newest hold of each mission: what Claude was unsure about, for the operator."""
    ids = [str(task_id) for task_id in task_ids]
    if not ids:
        return {}
    rows = await db.scalars(select(AuditLog).where(
        AuditLog.action == 'human_task.policy_held', AuditLog.entity_type == 'task',
        AuditLog.entity_id.in_(ids)).order_by(AuditLog.created_at))
    return {row.entity_id: row.payload_json or {} for row in rows}


async def review_next_mission(factory=async_session_factory, judge=None) -> bool:
    """Approve one waiting mission for publication, or hold it for an operator."""
    judge = judge or ai_review.mission_decision
    now = datetime.now(UTC)
    async with factory() as db:
        found = _first((await db.execute(
            select(Task.id, Task.updated_at).join(Job, Job.id == Task.job_id)
            .where(Task.human_contract_json['schema_version'].as_string() == 'tm.human-task.v1',
                   Task.human_policy_status == 'pending', Task.status.not_in(('approved', 'cancelled')),
                   Job.status.in_(('draft', 'quoted')))
            .order_by(Task.created_at, Task.id))).all(), 'mission', now)
        if not found:
            return False
        key, stamp = found
        task = await db.get(Task, key[1], options=[lazyload('*')])
        try:
            human_tasks.validate_policy(HumanTaskContract.model_validate(task.human_contract_json))
        except (HTTPException, ValidationError):
            # It can no longer be published as written, for instance once its deadline has passed.
            _seen[key] = stamp
            return True
        content = mission_content(task.human_contract_json)
        digest = _digest(content)
        if (await held_missions(db, [task.id])).get(str(task.id), {}).get('digest') == digest:
            _seen[key] = stamp
            return True
    try:
        decision, usage = await judge(content)
    except ReviewUnavailable as exc:
        return await _unavailable(factory, key, exc.code)
    record = {'reviewer': REVIEWER, 'reason': decision.reason.strip()[:1200], 'digest': digest, **usage}
    try:
        async with factory.begin() as db:
            job = await lock_job(db, await db.scalar(select(Task.job_id).where(Task.id == key[1])))
            task = await db.get(Task, key[1], options=[lazyload('*')], populate_existing=True)
            if task.human_policy_status != 'pending' or _digest(mission_content(task.human_contract_json)) != digest:
                return True
            if decision.decision == 'approve':
                await human_tasks.approve(db, job, task, actor_type='system', actor_id=REVIEWER, payload=record)
            else:
                concerns = sorted({c if c in CONCERNS else 'unclear' for c in decision.concerns}) or ['unclear']
                await log_audit(db, actor_type='system', actor_id=REVIEWER, action='human_task.policy_held',
                                entity_type='task', entity_id=str(task.id), payload={**record, 'concerns': concerns})
                await queue_operator_alert(db, f'mission-held:{task.id}', 'Une mission est retenue avant publication', [
                    'La vérification automatique n’a pas publié une mission : elle demande l’avis d’une personne.',
                    'Points relevés : ' + ', '.join(concerns) + '.',
                    'La mission reste non publiée et ne peut pas être payée tant qu’elle n’est pas approuvée.',
                    f'À faire : ouvrir {REVIEW_URL}, lire la mission et le motif indiqué, puis la publier si elle '
                    'est conforme, ou prévenir le client.'])
                _seen[key] = stamp
            log.info('auto_review_mission decision=%s', decision.decision)
    except HTTPException as exc:
        # The job moved on while Claude was reading: nothing to publish here any more.
        log.warning('auto_review_mission_not_publishable status=%s', exc.status_code)
        _seen[key] = stamp
    _settled(key)
    return True


async def run_once(factory=async_session_factory) -> bool:
    if not active():
        return False
    worked = False
    if _outage['until'] <= datetime.now(UTC):
        worked = await review_next_worker(factory)
    if missions_active() and _outage['until'] <= datetime.now(UTC):
        worked = await review_next_mission(factory) or worked
    return worked


async def run():
    while True:
        try:
            worked = await run_once()
        except Exception as exc:
            # Never log profile or mission text, nor exception strings with database parameters.
            log.error('auto_review_failed error=%s', type(exc).__name__)
            worked = False
            await asyncio.sleep(15)
        await asyncio.sleep(1 if worked else 5)


if __name__ == '__main__':
    logging.basicConfig(level=logging.INFO)
    asyncio.run(run())

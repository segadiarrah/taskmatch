"""Human identity and scoped mandates; existing User accounts remain authoritative."""
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import lazyload

from app.core.config import settings
from app.core.database import get_db
from app.core.deps import get_current_active_user, require_role
from app.core.security import create_access_token
from app.middleware.audit import log_audit
from app.models import Agent, User
from app.models.billing import StripeConnectAccount
from app.models.human import Principal, Delegation, WorkerProfile
from app.schemas.human import (PayoutDetailsUpdate, PrincipalCreate, DelegationCreate, WorkerUpdate,
                               WorkerVerification)
from app.services import auto_review, bank_payouts, stripe_connect
from app.services.auto_review import REVIEW_URL
from app.services.human_authorization import enabled, owned_principal
from app.services.human_tasks import CATEGORIES
from app.services.human_workers import eligibility
from app.services.operator_alerts import queue_operator_alert

router = APIRouter(dependencies=[Depends(enabled)])


@router.get('/principals')
async def list_principals(user=Depends(get_current_active_user), db=Depends(get_db, scope="function")):
    return [{'id': str(p.id), 'kind': p.kind, 'display_name': p.display_name} for p in
            (await db.scalars(select(Principal).where(Principal.owner_user_id == user.id))).all()]


@router.post('/principals', status_code=201)
async def create_principal(body: PrincipalCreate, user=Depends(get_current_active_user), db=Depends(get_db, scope="function")):
    await db.scalar(select(User).options(lazyload('*')).where(User.id == user.id).with_for_update())
    p = await db.scalar(select(Principal).where(Principal.owner_user_id == user.id, Principal.kind == body.kind))
    if not p:
        p = Principal(owner_user_id=user.id, **body.model_dump())
        db.add(p)
        await db.flush()
    return {'id': str(p.id), 'kind': p.kind, 'display_name': p.display_name}


@router.post('/principals/{principal_id}/delegations', status_code=201)
async def create_delegation(principal_id: uuid.UUID, body: DelegationCreate,
                            user=Depends(get_current_active_user), db=Depends(get_db, scope="function")):
    p = await owned_principal(db, principal_id, user, lock=True)
    agent = await db.get(Agent, body.agent_id, options=[lazyload('*')])
    if not agent or agent.developer_user_id != user.id or agent.status != 'active' or '/experts/' in agent.endpoint_url:
        raise HTTPException(403, 'An active AI agent owned by the principal account is required')
    if not set(body.categories).issubset(CATEGORIES):
        raise HTTPException(422, 'Unknown delegation category')
    d = Delegation(principal_id=p.id, **body.model_dump())
    db.add(d)
    await db.flush()
    token = create_access_token({'sub': str(user.id), 'scope':'human_tasks', 'delegation_id':str(d.id)},
                                expires_delta=d.expires_at-datetime.now(timezone.utc))
    await log_audit(db, actor_type='user', actor_id=str(user.id), action='delegation.created',
                    entity_type='delegation', entity_id=str(d.id), payload={'max_amount_minor':d.max_amount_minor})
    return {'id':str(d.id), 'access_token':token, 'token_type':'bearer',
            'expires_at':d.expires_at, 'max_amount_minor':d.max_amount_minor}


@router.delete('/principals/{principal_id}/delegations/{delegation_id}')
async def revoke(principal_id: uuid.UUID, delegation_id: uuid.UUID,
                 user=Depends(get_current_active_user), db=Depends(get_db, scope="function")):
    await owned_principal(db, principal_id, user, lock=True)
    d = await db.scalar(select(Delegation).where(Delegation.id == delegation_id,
                    Delegation.principal_id == principal_id).with_for_update())
    if not d:
        raise HTTPException(404, 'Delegation not found')
    d.revoked_at = datetime.now(timezone.utc)
    await log_audit(db, actor_type='user', actor_id=str(user.id), action='delegation.revoked',
                    entity_type='delegation', entity_id=str(d.id))
    return {'status':'revoked'}


async def verification_note(db, p):
    """The reviewer's note is shown to the worker only when it asks for something.

    A person's note on an approval stays with the operator. The automatic review
    writes its note for the worker: it says what a skill left unverified still needs.
    """
    if p.verification_status not in ('rejected', 'verified'):
        return None
    payload = await auto_review.last_decision(db, p.user_id)
    if not payload or payload.get('verification_status') != p.verification_status:
        return None
    if p.verification_status == 'verified':
        unverified = set((p.profile or {}).get('skills', [])) - set(p.attested_skills or [])
        if (not unverified or payload.get('reviewer') != auto_review.REVIEWER
                or payload.get('digest') != await auto_review.worker_digest(db, p)):
            return None
    return payload.get('notes') or None


async def worker_view(db, p):
    if not p:
        return None
    reasons = await eligibility(db, p.user_id)
    account = await db.get(StripeConnectAccount, p.user_id)
    return {**p.profile, 'user_id':str(p.user_id), 'agent_id':str(p.agent_id),
            'verification_status':p.verification_status, 'attested_skills':p.attested_skills,
            'verification_note': await verification_note(db, p),
            # Tells the page whether a decision comes within moments or from an operator.
            'automatic_review': auto_review.active(),
            # Refreshing payouts only means something once an account exists.
            'payout_account': bool(account and account.account_id),
            # How this worker can be paid: by the operator's transfer, by a hosted payout account.
            'payout_methods': {'bank_transfer': bank_payouts.enabled(),
                               'stripe': stripe_connect.connect_enabled() and settings.STRIPE_CONNECT_ONBOARDING,
                               # Mobile money services offered by name; any other can be typed.
                               'wallets': [{'id': key, 'name': name} for key, name in bank_payouts.WALLET_NAMES.items()]},
            'payout_details': bank_payouts.summary(await bank_payouts.get(db, p.user_id)),
            # Accepted work waiting for the worker to say which account to pay.
            'payout_waiting': (len(await bank_payouts.waiting(db, p.user_id))
                               if not await bank_payouts.get(db, p.user_id) else 0),
            'data_consent':p.data_consent, 'payment_eligible':not reasons, 'eligibility_reasons':reasons}


@router.get('/workers/me')
async def get_worker(user=Depends(get_current_active_user), db=Depends(get_db, scope="function")):
    return await worker_view(db, await db.get(WorkerProfile, user.id))


@router.put('/workers/me/payout-details')
async def save_payout_details(body: PayoutDetailsUpdate, user=Depends(get_current_active_user),
                              db=Depends(get_db, scope="function")):
    """The bank account the operator pays accepted work on. The number is never read back."""
    try:
        await bank_payouts.save(db, user, body.holder_name, body.iban, body.bic,
                                method=body.method, wallet=body.wallet, number=body.number)
    except bank_payouts.InvalidDetails as exc:
        raise HTTPException(422, {'field': str(exc)}) from exc
    await db.commit()
    return await worker_view(db, await db.get(WorkerProfile, user.id))


@router.delete('/workers/me/payout-details')
async def delete_payout_details(user=Depends(get_current_active_user), db=Depends(get_db, scope="function")):
    """A worker can take their bank account back at any time; work still due then waits."""
    await bank_payouts.remove(db, user)
    await db.commit()
    return await worker_view(db, await db.get(WorkerProfile, user.id))


@router.get('/workers/me/defaults')
async def worker_defaults(user=Depends(get_current_active_user), db=Depends(get_db, scope="function")):
    """What the person already told us at sign-up, to prefill a first profile."""
    account = await db.get(User, user.id, options=[lazyload('*')])
    context = (account.registration_attribution or {}) if account else {}
    country = context.get('country')
    language = context.get('language')
    return {'country': country if isinstance(country, str) and len(country) == 2 else None,
            'language': language if isinstance(language, str) else None}


async def announce_pending_review(db):
    """Tell the operator, once a day and without any personal data, that a profile waits."""
    day = datetime.now(timezone.utc).date().isoformat()
    await queue_operator_alert(db, 'worker-profile-review:' + day, 'Un profil de prestataire attend sa vérification', [
        'Un prestataire a enregistré ou modifié son profil et attend une vérification manuelle.',
        'Tant que le profil n’est pas vérifié, il ne peut accepter aucune mission.',
        f'À faire : ouvrir {REVIEW_URL}, section « Profils des travailleurs », cocher les compétences '
        'vérifiées puis cliquer sur « Vérifier le profil », ou « Demander des compléments » avec une note '
        'qui explique au prestataire ce qu’il doit modifier (il la lit sur son profil).',
    ])


@router.put('/workers/me')
async def save_worker(body: WorkerUpdate, user=Depends(get_current_active_user), db=Depends(get_db, scope="function")):
    await db.scalar(select(User).options(lazyload('*')).where(User.id == user.id).with_for_update())
    p = await db.get(WorkerProfile, user.id)
    if p is None:
        humans = list((await db.scalars(select(Agent).options(lazyload('*')).where(
            Agent.developer_user_id == user.id, Agent.endpoint_url.contains('/experts/')))).all())
        if len(humans) > 1:
            raise HTTPException(409, 'Multiple historical human profiles require administrator consolidation')
        agent = humans[0] if humans else Agent(id=uuid.uuid4(), developer_user_id=user.id,
                slug='human-'+str(user.id), name=user.full_name, description='Human worker',
                endpoint_url='/experts/'+str(user.id), status='active')
        if not humans:
            db.add(agent)
            await db.flush()
        p = WorkerProfile(user_id=user.id, agent_id=agent.id, attested_skills=[])
        db.add(p)
    old = p.profile or {}
    if old and old.get('country') != body.country:
        p.verification_status = 'pending'
        p.attested_skills = []
    elif p.verification_status == 'rejected':
        # Saving after a request for changes is the worker's answer: review it again.
        p.verification_status = 'pending'
    # A skill the worker no longer offers is no longer verified: offering it again means a new check.
    kept = [s for s in (p.attested_skills or []) if s in body.skills]
    if kept != list(p.attested_skills or []):
        p.attested_skills = kept
    p.profile = body.model_dump(exclude={'data_consent'})
    p.data_consent = body.data_consent
    await db.flush()
    await log_audit(db, actor_type='user', actor_id=str(user.id), action='worker.profile_updated',
                    entity_type='worker', entity_id=str(user.id), payload={'consent':p.data_consent})
    added = set(body.skills) - set(old.get('skills', [])) - set(p.attested_skills or [])
    waits = (p.verification_status or 'pending') == 'pending' or (p.verification_status == 'verified' and added)
    if waits and not auto_review.active():
        # Without the automatic review, a person checks the profile, and any skill added after verification.
        await announce_pending_review(db)
    return await worker_view(db, p)


@router.post('/workers/{user_id}/verify')
async def verify_worker(user_id: uuid.UUID, body: WorkerVerification,
                        user=Depends(require_role('admin')), db=Depends(get_db, scope="function")):
    if user.id == user_id:
        raise HTTPException(403, 'Independent verification required')
    p = await db.scalar(select(WorkerProfile).where(WorkerProfile.user_id == user_id).with_for_update())
    if not p:
        raise HTTPException(404, 'Worker profile not found')
    declared = set((p.profile or {}).get('skills', []))
    if not set(body.attested_skills).issubset(declared):
        raise HTTPException(422, 'Verified skills must be among the skills the worker declared')
    p.verification_status = body.verification_status
    p.attested_skills = body.attested_skills
    # The digest ties the decision to what was read: it stands until the worker changes the profile.
    await log_audit(db, actor_type='user', actor_id=str(user.id), action='worker.verified',
                    entity_type='worker', entity_id=str(user_id),
                    payload={**body.model_dump(), 'digest': await auto_review.worker_digest(db, p)})
    return await worker_view(db, p)

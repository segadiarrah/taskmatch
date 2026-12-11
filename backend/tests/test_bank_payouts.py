"""A worker without a payout account is paid by the operator's transfer, once and only once."""
import uuid
from email.message import EmailMessage

import pytest
from sqlalchemy import select, update

from app.core.config import settings
from app.models import AuditLog
from app.models.billing import BillingOperation, JobFunding, PayoutDetails, StripeConnectAccount
from app.models.job import Job
from app.models.mail import MailOutbox
from app.models.payment import PaymentRecord
from app.services import bank_payouts
from test_human_tasks import human_enabled as human_enabled
from test_lifecycle_integration import market as market, request, submitted_task
from test_stripe_lifecycle import funding_for

IBAN = 'FR76 3000 6000 0112 3456 7890 189'
DETAILS = {'holder_name': 'Camille Martin', 'iban': IBAN, 'bic': 'agrifrpp'}
PROFILE = {'country': 'FR', 'languages': ['fr'], 'timezone': 'Europe/Paris', 'skills': ['translation'],
           'available': True, 'data_consent': True}


@pytest.fixture(autouse=True)
def transfers_by_the_operator(monkeypatch):
    monkeypatch.setattr(settings, 'BANK_PAYOUTS_ENABLED', True)
    monkeypatch.setattr(settings, 'AI_REVIEW_ENABLED', False)
    # The vault refuses the default application secret: give the tests a real key of their own.
    monkeypatch.setattr(settings, 'VAULT_SECRET_KEY', 'bank-payout-tests-vault-key-0001', raising=False)


async def worker(m, role='developer', *, verified=True):
    await request(m, 'PUT', '/workers/me', role=role, json=PROFILE)
    if verified:
        await request(m, 'POST', f"/workers/{m.users[role].id}/verify", role='admin',
                      json={'verification_status': 'verified', 'attested_skills': ['translation'],
                            'notes': 'Identity verified independently'})
    return await request(m, 'GET', '/workers/me', role=role)


async def accepted_work(m):
    """Funded work, delivered, approved and accepted by the client: the worker's share is due."""
    job_id, _task_id, _assignment, submission_id = await submitted_task(m)
    funding = await funding_for(m, job_id)
    await request(m, 'POST', f'/submissions/{submission_id}/reviews', expected=201,
                  json={'submission_id': submission_id, 'decision': 'approved', 'score': 95})
    async with m.db() as db:
        from app.services.workflow_service import finalize_job_if_done
        await finalize_job_if_done(db, await db.get(Job, uuid.UUID(job_id)))
        await db.commit()
    await request(m, 'POST', f'/jobs/{job_id}/accept')
    async with m.db() as db:
        payment = await db.scalar(select(PaymentRecord).where(PaymentRecord.job_id == uuid.UUID(job_id)))
    return job_id, funding, payment


async def start(m, payment, *, expected=200):
    """The operator opens the transfer: the payment is reserved and the account displayed."""
    return await request(m, 'POST', f'/payments/{payment.id}/bank-transfer', role='admin', expected=expected)


async def rows(m, model, *where):
    async with m.db() as db:
        return list((await db.scalars(select(model).where(*where))).all())


async def transfer_alerts(m):
    return [a for a in await rows(m, MailOutbox, MailOutbox.kind == 'alert')
            if a.payload['subject'] == 'Un versement par virement est à faire']


@pytest.mark.parametrize('iban', [IBAN, 'GB82 WEST 1234 5698 7654 32', 'de89-3704-0044-0532-0130-00',
                                  'NL91ABNA0417164300'])
def test_real_account_numbers_are_accepted(iban):
    cleaned = bank_payouts.clean_iban(iban)
    assert cleaned == cleaned.upper() and ' ' not in cleaned and '-' not in cleaned


@pytest.mark.parametrize('iban', ['', 'FR76 3000 6000 0112 3456 7890 188', 'FR76 3000 6000 0112 3456 7890 18',
                                  'GB82 WEST 1234 5698 7654 321', '1234567890123456', 'FR7630006000011234567890189<'])
def test_mistyped_account_numbers_are_refused(iban):
    with pytest.raises(bank_payouts.InvalidDetails):
        bank_payouts.clean_iban(iban)


@pytest.mark.parametrize('field,value', [('holder_name', 'C'), ('holder_name', 'Camille <b>'),
                                         ('iban', 'FR76 3000 6000 0112 3456 7890 188'), ('bic', 'AGRI')])
async def test_a_worker_is_told_which_field_is_wrong(market, human_enabled, field, value):
    await worker(market)
    answer = await request(market, 'PUT', '/workers/me/payout-details', role='developer', expected=422,
                           json={**DETAILS, field: value})
    assert answer['detail'] == {'field': field}
    assert await rows(market, PayoutDetails) == []


async def test_a_verified_worker_takes_missions_before_giving_any_bank_details(market, human_enabled):
    before = await worker(market)
    # Nobody is lost for not having typed an account number yet.
    assert before['payment_eligible'] is True and before['eligibility_reasons'] == []
    assert before['payout_methods']['bank_transfer'] is True and before['payout_details'] is None
    assert before['payout_waiting'] == 0
    saved = await request(market, 'PUT', '/workers/me/payout-details', role='developer', json=DETAILS)
    assert saved['payment_eligible'] is True and saved['eligibility_reasons'] == []
    assert saved['payout_details']['holder_name'] == 'Camille Martin'
    assert saved['payout_details']['iban_masked'] == 'FR•• •••• 0189' and saved['payout_details']['bic'] == 'AGRIFRPP'
    # The number is stored encrypted and never returned.
    stored, = await rows(market, PayoutDetails)
    assert '30006000011234567890189' not in stored.iban_encrypted
    assert '30006000011234567890189' not in str(saved)
    audit, = await rows(market, AuditLog, AuditLog.action == 'worker.payout_details_saved')
    assert audit.payload_json == {'country': 'FR', 'last4': '0189', 'method': 'iban', 'replaced': False}


async def test_every_change_of_account_is_announced_to_its_owner(market, human_enabled):
    await worker(market)
    await request(market, 'PUT', '/workers/me/payout-details', role='developer', json=DETAILS)
    await request(market, 'PUT', '/workers/me/payout-details', role='developer',
                  json={'holder_name': 'Camille Martin', 'iban': 'GB82 WEST 1234 5698 7654 32'})
    mails = await rows(market, MailOutbox, MailOutbox.kind == 'worker_payout')
    assert [(m.payload['event'], m.payload['last4']) for m in mails] == [('details', '0189'), ('details', '5432')]
    assert all('WEST' not in str(m.payload) and '3000' not in str(m.payload) for m in mails)
    stored, = await rows(market, PayoutDetails)
    assert (stored.iban_country, stored.iban_last4, stored.bic) == ('GB', '5432', None)
    audits = await rows(market, AuditLog, AuditLog.action == 'worker.payout_details_saved')
    assert sorted(a.payload_json['replaced'] for a in audits) == [False, True]


async def test_bank_details_need_a_profile_and_the_option(market, human_enabled, monkeypatch):
    await request(market, 'PUT', '/workers/me/payout-details', role='developer', expected=409, json=DETAILS)
    await worker(market)
    monkeypatch.setattr(settings, 'BANK_PAYOUTS_ENABLED', False)
    await request(market, 'PUT', '/workers/me/payout-details', role='developer', expected=409, json=DETAILS)
    view = await request(market, 'GET', '/workers/me', role='developer')
    assert view['payout_methods']['bank_transfer'] is False
    assert view['eligibility_reasons'] == ['payment_onboarding_required']


async def test_details_saved_before_the_option_closed_no_longer_count(market, human_enabled, monkeypatch):
    await worker(market)
    await request(market, 'PUT', '/workers/me/payout-details', role='developer', json=DETAILS)
    monkeypatch.setattr(settings, 'BANK_PAYOUTS_ENABLED', False)
    view = await request(market, 'GET', '/workers/me', role='developer')
    assert view['eligibility_reasons'] == ['payment_onboarding_required']


async def test_accepted_work_is_handed_to_the_operator_when_there_is_no_payout_account(market, human_enabled):
    await worker(market)
    await request(market, 'PUT', '/workers/me/payout-details', role='developer', json=DETAILS)
    _job, _funding, payment = await accepted_work(market)
    assert (payment.provider, payment.payment_status, payment.transfer_id) == ('bank_transfer', 'releasable', None)
    # No automatic transfer may run beside the operator's.
    assert await rows(market, BillingOperation, BillingOperation.kind == 'transfer') == []
    alert, = await transfer_alerts(market)
    assert 'Camille' not in str(alert.payload) and '0189' not in str(alert.payload)
    due, = await rows(market, AuditLog, AuditLog.action == 'payment.bank_transfer_due')
    assert due.entity_id == str(payment.id)
    earnings = await request(market, 'GET', '/worker-portal/earnings', role='developer')
    assert earnings['items'][0]['method'] == 'bank_transfer' and earnings['items'][0]['status'] == 'releasable'


async def test_a_ready_payout_account_keeps_the_automatic_transfer(market, human_enabled):
    await worker(market)
    await request(market, 'PUT', '/workers/me/payout-details', role='developer', json=DETAILS)
    async with market.db() as db:
        db.add(StripeConnectAccount(user_id=market.users['developer'].id, account_id='acct_ready',
                                    transfers_enabled=True, payouts_enabled=True, livemode=False))
        await db.commit()
    _job, _funding, payment = await accepted_work(market)
    assert (payment.provider, payment.payment_status) == ('stripe_connect', 'releasable')
    operation, = await rows(market, BillingOperation, BillingOperation.kind == 'transfer')
    assert operation.key == f'transfer:{payment.id}'
    assert await transfer_alerts(market) == []


async def test_someone_who_is_not_a_worker_keeps_the_automatic_route(market, human_enabled):
    _job, _funding, payment = await accepted_work(market)
    assert payment.provider == 'stripe_connect'
    assert len(await rows(market, BillingOperation, BillingOperation.kind == 'transfer')) == 1


async def test_money_due_before_the_account_is_known_waits_for_the_worker(market, human_enabled):
    await worker(market)
    _job, _funding, payment = await accepted_work(market)
    assert (payment.provider, payment.payment_status) == ('bank_transfer', 'releasable')
    assert await rows(market, BillingOperation, BillingOperation.kind == 'transfer') == []
    # The worker is asked for the account; the operator has nothing to do yet.
    asked, = await rows(market, MailOutbox, MailOutbox.kind == 'worker_payout')
    assert asked.payload['event'] == 'waiting' and asked.payload['amount'].endswith(payment.currency.upper())
    assert await transfer_alerts(market) == []
    assert (await request(market, 'GET', '/workers/me', role='developer'))['payout_waiting'] == 1
    path = f'/payments/{payment.id}/bank-transfer'
    await start(market, payment, expected=409)
    await request(market, 'POST', path + '/paid', role='admin', expected=409, json={'reference': 'VIR-1'})
    # The account arrives: now the transfer is the operator's to make.
    saved = await request(market, 'PUT', '/workers/me/payout-details', role='developer', json=DETAILS)
    assert saved['payout_waiting'] == 0
    assert len(await transfer_alerts(market)) == 1
    await start(market, payment)
    paid = await request(market, 'POST', path + '/paid', role='admin', json={'reference': 'VIR-1'})
    assert paid['payment_status'] == 'paid'


async def test_a_payout_account_opened_instead_takes_the_waiting_payment_back(market, human_enabled):
    from app.services import billing_service
    await worker(market)
    _job, _funding, payment = await accepted_work(market)
    assert payment.provider == 'bank_transfer'
    async with market.db() as db:
        db.add(StripeConnectAccount(user_id=market.users['developer'].id, account_id='acct_later',
                                    transfers_enabled=True, payouts_enabled=True, livemode=False))
        await db.flush()
        await billing_service.queue_user_payouts(db, market.users['developer'].id)
        await db.commit()
        assert (await db.get(PaymentRecord, payment.id)).provider == 'stripe_connect'
    operation, = await rows(market, BillingOperation, BillingOperation.kind == 'transfer')
    assert operation.key == f'transfer:{payment.id}'
    await request(market, 'POST', f'/payments/{payment.id}/bank-transfer/paid', role='admin', expected=409,
                  json={'reference': 'VIR-1'})


async def test_with_bank_details_on_file_the_operator_keeps_the_payment(market, human_enabled):
    from app.services import billing_service
    await worker(market)
    await request(market, 'PUT', '/workers/me/payout-details', role='developer', json=DETAILS)
    _job, _funding, payment = await accepted_work(market)
    async with market.db() as db:
        db.add(StripeConnectAccount(user_id=market.users['developer'].id, account_id='acct_later',
                                    transfers_enabled=True, payouts_enabled=True, livemode=False))
        await db.flush()
        await billing_service.queue_user_payouts(db, market.users['developer'].id)
        await db.commit()
        assert (await db.get(PaymentRecord, payment.id)).provider == 'bank_transfer'
    assert await rows(market, BillingOperation, BillingOperation.kind == 'transfer') == []


async def test_the_operator_reads_the_account_and_records_the_transfer(market, human_enabled):
    await worker(market)
    await request(market, 'PUT', '/workers/me/payout-details', role='developer', json=DETAILS)
    _job, _funding, payment = await accepted_work(market)
    path = f'/payments/{payment.id}/bank-transfer'
    await request(market, 'POST', path, role='developer', expected=403)
    await request(market, 'POST', path, expected=403)
    # A transfer is recorded only for an account that was displayed, after the checks.
    await request(market, 'POST', path + '/paid', role='admin', expected=409, json={'reference': 'VIR-0'})
    seen = await start(market, payment)
    assert seen['iban'] == 'FR7630006000011234567890189' and seen['holder_name'] == 'Camille Martin'
    assert seen['bic'] == 'AGRIFRPP' and seen['status'] == 'processing' and seen['changed'] is False
    assert seen['amount'] == float(payment.net_amount) and seen['label'] == f'TaskMatch {str(payment.id)[:8]}'
    view, = await rows(market, AuditLog, AuditLog.action == 'payment.bank_details_viewed')
    assert view.actor_id == str(market.users['admin'].id)
    assert view.payload_json == {'country': 'FR', 'last4': '0189', 'method': 'iban'}
    reserved, = await rows(market, PaymentRecord, PaymentRecord.id == payment.id)
    assert reserved.payment_status == 'processing' and reserved.bank_destination.startswith('FR0189:')
    # Displaying again changes nothing.
    assert (await start(market, payment))['iban'] == seen['iban']

    await request(market, 'POST', path + '/paid', role='developer', expected=403, json={'reference': 'VIR-1'})
    await request(market, 'POST', path + '/paid', role='admin', expected=422, json={'reference': ' x '})
    paid = await request(market, 'POST', path + '/paid', role='admin', json={'reference': '  VIR 2026-12-11 / 0042 '})
    assert paid['payment_status'] == 'paid' and paid['provider_ref'] == 'VIR 2026-12-11 / 0042'
    # Recording the same transfer twice changes nothing; another reference is refused.
    await request(market, 'POST', path + '/paid', role='admin', json={'reference': 'VIR 2026-12-11 / 0042'})
    await request(market, 'POST', path + '/paid', role='admin', expected=409, json={'reference': 'VIR-OTHER'})
    record, = await rows(market, AuditLog, AuditLog.action == 'payment.bank_transfer_paid')
    assert record.payload_json['reference'] == 'VIR 2026-12-11 / 0042' and record.payload_json['last4'] == '0189'
    sent, = [m for m in await rows(market, MailOutbox, MailOutbox.kind == 'worker_payout')
             if m.payload['event'] == 'sent']
    assert sent.payload['reference'] == 'VIR 2026-12-11 / 0042' and sent.payload['last4'] == '0189'
    assert sent.payload['amount'].endswith(payment.currency.upper())
    earnings = await request(market, 'GET', '/worker-portal/earnings', role='developer')
    assert (earnings['items'][0]['status'], earnings['items'][0]['reference']) == ('paid', 'VIR 2026-12-11 / 0042')
    assert await rows(market, BillingOperation, BillingOperation.kind == 'transfer') == []


@pytest.mark.parametrize('state', ['disputed', 'refund_pending', 'refunded'])
async def test_contested_or_refunded_client_money_is_never_paid_out(market, human_enabled, state):
    await worker(market)
    await request(market, 'PUT', '/workers/me/payout-details', role='developer', json=DETAILS)
    _job, funding, payment = await accepted_work(market)
    async with market.db() as db:
        await db.execute(update(JobFunding).where(JobFunding.id == funding.id).values(status=state))
        await db.commit()
    # The account is not even displayed: nothing can leave for it.
    await start(market, payment, expected=402)
    await request(market, 'POST', f'/payments/{payment.id}/bank-transfer/paid', role='admin', expected=409,
                  json={'reference': 'VIR-1'})
    async with market.db() as db:
        assert (await db.get(PaymentRecord, payment.id)).payment_status == 'releasable'
    assert await rows(market, AuditLog, AuditLog.action == 'payment.bank_details_viewed') == []


async def test_money_contested_during_the_transfer_is_not_recorded_as_paid(market, human_enabled):
    await worker(market)
    await request(market, 'PUT', '/workers/me/payout-details', role='developer', json=DETAILS)
    _job, funding, payment = await accepted_work(market)
    await start(market, payment)
    async with market.db() as db:
        await db.execute(update(JobFunding).where(JobFunding.id == funding.id).values(status='disputed'))
        await db.commit()
    await request(market, 'POST', f'/payments/{payment.id}/bank-transfer/paid', role='admin', expected=402,
                  json={'reference': 'VIR-1'})
    async with market.db() as db:
        assert (await db.get(PaymentRecord, payment.id)).payment_status == 'processing'


async def test_only_payments_handed_to_the_operator_can_be_recorded(market, human_enabled):
    _job, _funding, payment = await accepted_work(market)
    await start(market, payment, expected=409)
    await request(market, 'POST', f'/payments/{payment.id}/bank-transfer/paid', role='admin', expected=409,
                  json={'reference': 'VIR-1'})
    await request(market, 'POST', f'/payments/{payment.id}/bank-transfer/release', role='admin', expected=409)
    await request(market, 'POST', f'/payments/{uuid.uuid4()}/bank-transfer/paid', role='admin', expected=404,
                  json={'reference': 'VIR-1'})


async def test_a_payment_released_before_the_option_opened_follows_the_bank_details(market, human_enabled,
                                                                                 monkeypatch):
    await worker(market)
    monkeypatch.setattr(settings, 'BANK_PAYOUTS_ENABLED', False)
    _job, _funding, payment = await accepted_work(market)
    assert payment.provider == 'stripe_connect'
    monkeypatch.setattr(settings, 'BANK_PAYOUTS_ENABLED', True)
    await request(market, 'PUT', '/workers/me/payout-details', role='developer', json=DETAILS)
    async with market.db() as db:
        moved = await db.get(PaymentRecord, payment.id)
        assert (moved.provider, moved.payment_status) == ('bank_transfer', 'releasable')
    # The automatic transfer that had not started is withdrawn.
    assert await rows(market, BillingOperation, BillingOperation.kind == 'transfer') == []


@pytest.mark.parametrize('started', ['external', 'processing'])
async def test_a_transfer_already_under_way_is_never_doubled(market, human_enabled, started, monkeypatch):
    from app.services import billing_service
    await worker(market)
    monkeypatch.setattr(settings, 'BANK_PAYOUTS_ENABLED', False)
    _job, _funding, payment = await accepted_work(market)
    monkeypatch.setattr(settings, 'BANK_PAYOUTS_ENABLED', True)
    async with market.db() as db:
        operation = await db.scalar(select(BillingOperation).where(BillingOperation.kind == 'transfer'))
        if started == 'external':
            operation.external_started_at = billing_service.now()
        else:
            operation.status = 'processing'
        await db.commit()
    await request(market, 'PUT', '/workers/me/payout-details', role='developer', json=DETAILS)
    async with market.db() as db:
        assert (await db.get(PaymentRecord, payment.id)).provider == 'stripe_connect'
    assert len(await rows(market, BillingOperation, BillingOperation.kind == 'transfer')) == 1
    await request(market, 'POST', f'/payments/{payment.id}/bank-transfer/paid', role='admin', expected=409,
                  json={'reference': 'VIR-1'})


async def test_a_refund_leaves_a_transfer_already_sent_as_paid(market, human_enabled):
    from app.services.billing_processors import _not_settled_by_bank
    await worker(market)
    await request(market, 'PUT', '/workers/me/payout-details', role='developer', json=DETAILS)
    _job, funding, payment = await accepted_work(market)
    await start(market, payment)
    await request(market, 'POST', f'/payments/{payment.id}/bank-transfer/paid', role='admin', json={'reference': 'VIR-1'})
    async with market.db() as db:
        db.add(PaymentRecord(job_id=payment.job_id, client_user_id=payment.client_user_id, funding_id=funding.id,
                             gross_amount=1, platform_fee=0, net_amount=1, currency=payment.currency,
                             payment_status='releasable', provider='bank_transfer'))
        await db.flush()
        await db.execute(update(PaymentRecord).where(PaymentRecord.funding_id == funding.id, _not_settled_by_bank())
                         .values(payment_status='refunded'))
        await db.commit()
        states = sorted((await db.scalars(select(PaymentRecord.payment_status)
                                          .where(PaymentRecord.funding_id == funding.id))).all())
    assert states == ['paid', 'refunded']


async def test_a_failed_automatic_step_cannot_mark_a_bank_payment(market, human_enabled):
    from app.services import billing_worker
    await worker(market)
    await request(market, 'PUT', '/workers/me/payout-details', role='developer', json=DETAILS)
    _job, _funding, payment = await accepted_work(market)
    async with market.db() as db:
        from app.services import billing_service
        await billing_service.enqueue_operation(db, 'transfer', payment.id, f'transfer:{payment.id}')
        await db.commit()
    while await billing_worker.run_once(execution=False):
        pass
    async with market.db() as db:
        kept = await db.get(PaymentRecord, payment.id)
        assert (kept.provider, kept.payment_status, kept.payout_error) == ('bank_transfer', 'releasable', None)


@pytest.mark.parametrize('language', ['en', 'fr', 'es', 'pt', 'zh', 'de'])
@pytest.mark.parametrize('event', ['details', 'sent', 'waiting'])
def test_the_worker_is_written_to_in_their_language(language, event):
    message = EmailMessage()
    bank_payouts.render_mail(message, {'email': 'worker@example.com', 'language': language, 'event': event,
                                       'last4': '0189', 'amount': '42.00 EUR', 'reference': 'VIR-7',
                                       'mission': 'Relecture <b>'})
    text = message.get_body(('plain',)).get_content()
    html = message.get_body(('html',)).get_content()
    assert message['To'] == 'worker@example.com' and message['Subject'].startswith('TaskMatch | ')
    assert '{' not in text and '{' not in html
    assert settings.BILLING_SITE_URL.rstrip('/') + '/human-tasks?view=work' in text
    assert ('0189' in text) is (event != 'waiting')
    if event != 'details':
        assert '42.00 EUR' in text and 'Relecture &lt;b&gt;' in html
    if event == 'sent':
        assert 'VIR-7' in text


async def delivered_human_work(m):
    """A person's result waiting for the client's review on a paid mission."""
    from test_human_tasks import funded_human, verified_worker
    t = await funded_human(m)
    await verified_worker(m)
    await request(m, 'POST', f"/human-tasks/{t['task_id']}/claim", role='developer')
    sub = await request(m, 'POST', f"/human-tasks/{t['task_id']}/result", role='developer', expected=201,
                        json={'summary': 'Completed the review', 'evidence': {'report': 'Corrected translation'}})
    return t, sub


async def disputes(m):
    return [a for a in await rows(m, MailOutbox, MailOutbox.kind == 'alert')
            if a.payload['subject'] == 'Litige : un client conteste une livraison']


async def test_a_refused_delivery_is_brought_to_the_operator_team(market, human_enabled):
    t, sub = await delivered_human_work(market)
    await request(market, 'POST', f"/submissions/{sub['id']}/reviews", expected=201,
                  json={'submission_id': sub['id'], 'decision': 'rejected', 'notes': 'Not what was asked'})
    alert, = await disputes(market)
    text = ' '.join(alert.payload['lines'])
    assert f"mission={t['task_id']}" in text and 'reste sur le compte de la plateforme' in text
    # No name, no reason typed by the client: the alert only says where to look.
    assert 'Not what was asked' not in text


async def test_a_simple_request_for_changes_is_not_a_dispute(market, human_enabled):
    _t, sub = await delivered_human_work(market)
    await request(market, 'POST', f"/submissions/{sub['id']}/reviews", expected=201,
                  json={'submission_id': sub['id'], 'decision': 'rework_requested', 'notes': 'One more pass'})
    assert await disputes(market) == []


async def test_an_approved_delivery_raises_nothing(market, human_enabled):
    _t, sub = await delivered_human_work(market)
    await request(market, 'POST', f"/submissions/{sub['id']}/reviews", expected=201,
                  json={'submission_id': sub['id'], 'decision': 'approved'})
    assert await disputes(market) == []


async def test_a_worker_takes_their_bank_account_back_and_due_work_waits_again(market, human_enabled):
    await worker(market)
    await request(market, 'PUT', '/workers/me/payout-details', role='developer', json=DETAILS)
    _job, _funding, payment = await accepted_work(market)
    gone = await request(market, 'DELETE', '/workers/me/payout-details', role='developer')
    assert gone['payout_details'] is None and gone['payout_waiting'] == 1 and gone['payment_eligible'] is True
    assert await rows(market, PayoutDetails) == []
    removed, = await rows(market, AuditLog, AuditLog.action == 'worker.payout_details_removed')
    assert removed.payload_json == {'country': 'FR', 'last4': '0189'}
    # Nothing can be paid on an account that is no longer on file.
    await start(market, payment, expected=409)
    await request(market, 'POST', f'/payments/{payment.id}/bank-transfer/paid', role='admin', expected=409,
                  json={'reference': 'VIR-1'})
    # Deleting twice is harmless.
    await request(market, 'DELETE', '/workers/me/payout-details', role='developer')


async def test_a_last_refusal_closes_the_mission_and_calls_the_team(market, human_enabled):
    from app.models.task import Task
    t, sub = await delivered_human_work(market)
    async with market.db() as db:
        task = await db.get(Task, uuid.UUID(t['task_id']))
        task.max_retries = 1
        await db.commit()
    await request(market, 'POST', f"/submissions/{sub['id']}/reviews", expected=201,
                  json={'submission_id': sub['id'], 'decision': 'rework_requested', 'notes': 'Still wrong'})
    alert, = await disputes(market)
    assert 'refusé définitivement' in alert.payload['lines'][0]


async def test_a_contested_delivery_of_a_persons_work_reaches_the_team(market, human_enabled):
    t, sub = await delivered_human_work(market)
    await funding_for(market, t['parent_job_id'])
    await request(market, 'POST', f"/submissions/{sub['id']}/reviews", expected=201,
                  json={'submission_id': sub['id'], 'decision': 'approved'})
    await request(market, 'POST', f"/jobs/{t['parent_job_id']}/dispute", json={'reason': 'Half of it is missing'})
    alert, = await disputes(market)
    assert 'Half of it' not in str(alert.payload) and t['parent_job_id'] in ' '.join(alert.payload['lines'])


async def test_a_contested_automatic_delivery_is_simply_redone(market, human_enabled):
    job_id, _task_id, _assignment, submission_id = await submitted_task(market)
    await funding_for(market, job_id)
    await request(market, 'POST', f'/submissions/{submission_id}/reviews', expected=201,
                  json={'submission_id': submission_id, 'decision': 'approved', 'score': 95})
    async with market.db() as db:
        from app.services.workflow_service import finalize_job_if_done
        await finalize_job_if_done(db, await db.get(Job, uuid.UUID(job_id)))
        await db.commit()
    await request(market, 'POST', f'/jobs/{job_id}/dispute', json={'reason': 'Not good enough'})
    assert await disputes(market) == []


async def test_a_skill_the_worker_removes_is_no_longer_shown_as_verified(market, human_enabled):
    await request(market, 'PUT', '/workers/me', role='developer',
                  json={'country': 'FR', 'languages': ['fr'], 'timezone': 'Europe/Paris',
                        'skills': ['translation', 'proofreading'], 'available': True, 'data_consent': True})
    await request(market, 'POST', f"/workers/{market.users['developer'].id}/verify", role='admin',
                  json={'verification_status': 'verified', 'attested_skills': ['translation', 'proofreading'],
                        'notes': 'Checked'})
    saved = await request(market, 'PUT', '/workers/me', role='developer',
                          json={'country': 'FR', 'languages': ['fr'], 'timezone': 'Europe/Paris',
                                'skills': ['translation'], 'available': True, 'data_consent': True})
    assert saved['attested_skills'] == ['translation'] and saved['verification_status'] == 'verified'
    again = await request(market, 'PUT', '/workers/me', role='developer',
                          json={'country': 'FR', 'languages': ['fr'], 'timezone': 'Europe/Paris',
                                'skills': ['translation', 'proofreading'], 'available': True, 'data_consent': True})
    assert again['attested_skills'] == ['translation']


async def refused_for_good(m):
    """A person's delivery the client refused with the last request for changes: the mission is closed."""
    from app.models.task import Task
    t, sub = await delivered_human_work(m)
    await funding_for(m, t['parent_job_id'])
    async with m.db() as db:
        (await db.get(Task, uuid.UUID(t['task_id']))).max_retries = 1
        await db.execute(StripeConnectAccount.__table__.delete())
        await db.commit()
    await request(m, 'POST', f"/submissions/{sub['id']}/reviews", expected=201,
                  json={'submission_id': sub['id'], 'decision': 'rework_requested', 'notes': 'Still wrong'})
    return t, sub


async def test_the_team_gives_reason_to_the_worker_after_a_last_refusal(market, human_enabled):
    t, sub = await refused_for_good(market)
    approve = {'submission_id': sub['id'], 'decision': 'approved', 'notes': 'The delivery matches the request'}
    # Neither side can reopen the mission alone.
    await request(market, 'POST', f"/submissions/{sub['id']}/reviews", expected=409, json=approve)
    await request(market, 'POST', f"/submissions/{sub['id']}/reviews", role='developer', expected=403, json=approve)
    assert (await request(market, 'GET', f"/human-tasks/{t['task_id']}"))['actions']['can_overrule'] is False
    seen = await request(market, 'GET', f"/human-tasks/{t['task_id']}", role='admin')
    assert seen['status'] == 'cancelled' and seen['actions']['can_overrule'] is True
    # The team can only decide for the worker here: the refusal itself already stands.
    await request(market, 'POST', f"/submissions/{sub['id']}/reviews", role='admin', expected=409,
                  json={**approve, 'decision': 'rejected'})
    await request(market, 'POST', f"/submissions/{sub['id']}/reviews", role='admin', expected=201, json=approve)
    decided, = await rows(market, AuditLog, AuditLog.action == 'human_task.refusal_overruled')
    assert decided.entity_id == t['task_id']
    seen = await request(market, 'GET', f"/human-tasks/{t['task_id']}", role='admin')
    assert seen['status'] == 'approved' and seen['actions']['can_overrule'] is False
    assert seen['actions']['can_accept'] is True
    # Accepting in the client's place opens the worker's payment, by the operator's transfer.
    await request(market, 'POST', f"/jobs/{t['parent_job_id']}/accept", role='admin')
    payment, = await rows(market, PaymentRecord, PaymentRecord.job_id == uuid.UUID(t['parent_job_id']))
    assert (payment.provider, payment.payment_status) == ('bank_transfer', 'releasable')
    assert payment.developer_user_id == market.users['developer'].id
    # Decided once.
    await request(market, 'POST', f"/submissions/{sub['id']}/reviews", role='admin', expected=409, json=approve)


async def test_a_refunded_client_cannot_be_overruled(market, human_enabled):
    t, sub = await refused_for_good(market)
    async with market.db() as db:
        await db.execute(update(JobFunding).values(status='refunded'))
        await db.commit()
    await request(market, 'POST', f"/submissions/{sub['id']}/reviews", role='admin', expected=402,
                  json={'submission_id': sub['id'], 'decision': 'approved'})


async def test_the_team_accepts_in_the_clients_place_while_the_delivery_waits(market, human_enabled):
    t, sub = await delivered_human_work(market)
    await funding_for(market, t['parent_job_id'])
    await request(market, 'POST', f"/submissions/{sub['id']}/reviews", role='admin', expected=201,
                  json={'submission_id': sub['id'], 'decision': 'approved'})
    seen = await request(market, 'GET', f"/human-tasks/{t['task_id']}", role='admin')
    assert seen['actions']['can_accept'] is True
    assert (await request(market, 'GET', f"/human-tasks/{t['task_id']}", role='developer'))['actions']['can_accept'] is False


OTHER = {'holder_name': 'Camille Martin', 'iban': 'DE89 3704 0044 0532 0130 00', 'bic': None}


async def test_once_the_account_is_displayed_no_automatic_transfer_takes_the_payment(market, human_enabled):
    """The operator may be sending the money: the worker cannot have it sent a second way."""
    from app.services import billing_service
    await worker(market)
    await request(market, 'PUT', '/workers/me/payout-details', role='developer', json=DETAILS)
    _job, _funding, payment = await accepted_work(market)
    await start(market, payment)
    # The worker withdraws the account and opens a hosted payout account instead.
    await request(market, 'DELETE', '/workers/me/payout-details', role='developer')
    async with market.db() as db:
        db.add(StripeConnectAccount(user_id=market.users['developer'].id, account_id='acct_later',
                                    transfers_enabled=True, payouts_enabled=True, livemode=False))
        await db.flush()
        await billing_service.queue_user_payouts(db, market.users['developer'].id)
        await db.commit()
        kept = await db.get(PaymentRecord, payment.id)
        assert (kept.provider, kept.payment_status) == ('bank_transfer', 'processing')
    assert await rows(market, BillingOperation, BillingOperation.kind == 'transfer') == []
    # The account is gone: it is not shown again, but the transfer that left can be recorded.
    again = await start(market, payment)
    assert again['changed'] is True and again['iban'] is None and again['destination'] == 'FR•• •••• 0189'
    assert len(await rows(market, AuditLog, AuditLog.action == 'payment.bank_details_viewed')) == 1
    paid = await request(market, 'POST', f'/payments/{payment.id}/bank-transfer/paid', role='admin',
                         json={'reference': 'VIR-7'})
    assert paid['payment_status'] == 'paid'
    record, = await rows(market, AuditLog, AuditLog.action == 'payment.bank_transfer_paid')
    assert (record.payload_json['country'], record.payload_json['last4']) == ('FR', '0189')
    assert await rows(market, BillingOperation, BillingOperation.kind == 'transfer') == []


async def test_a_replaced_account_is_shown_only_after_the_operator_gives_the_first_transfer_up(market,
                                                                                               human_enabled):
    await worker(market)
    await request(market, 'PUT', '/workers/me/payout-details', role='developer', json=DETAILS)
    _job, _funding, payment = await accepted_work(market)
    await start(market, payment)
    await request(market, 'PUT', '/workers/me/payout-details', role='developer', json=OTHER)
    held = await start(market, payment)
    assert held['changed'] is True and held['iban'] is None and held['holder_name'] is None
    async with market.db() as db:
        assert (await db.get(PaymentRecord, payment.id)).bank_destination.startswith('FR0189:')
    path = f'/payments/{payment.id}/bank-transfer/release'
    await request(market, 'POST', path, role='developer', expected=403)
    freed = await request(market, 'POST', path, role='admin')
    assert freed['payment_status'] == 'releasable'
    assert len(await rows(market, AuditLog, AuditLog.action == 'payment.bank_transfer_released')) == 1
    await request(market, 'POST', path, role='admin')  # twice is harmless
    await request(market, 'POST', f'/payments/{payment.id}/bank-transfer/paid', role='admin', expected=409,
                  json={'reference': 'VIR-1'})
    shown = await start(market, payment)
    assert shown['changed'] is False and shown['iban'] == 'DE89370400440532013000'
    async with market.db() as db:
        assert (await db.get(PaymentRecord, payment.id)).bank_destination.startswith('DE3000:')


async def test_a_transfer_given_up_goes_to_the_payout_account_the_worker_opened(market, human_enabled):
    await worker(market)
    await request(market, 'PUT', '/workers/me/payout-details', role='developer', json=DETAILS)
    _job, _funding, payment = await accepted_work(market)
    await start(market, payment)
    await request(market, 'DELETE', '/workers/me/payout-details', role='developer')
    async with market.db() as db:
        db.add(StripeConnectAccount(user_id=market.users['developer'].id, account_id='acct_later',
                                    transfers_enabled=True, payouts_enabled=True, livemode=False))
        await db.commit()
    await request(market, 'POST', f'/payments/{payment.id}/bank-transfer/release', role='admin')
    async with market.db() as db:
        moved = await db.get(PaymentRecord, payment.id)
        assert (moved.provider, moved.payment_status, moved.bank_destination) == ('stripe_connect', 'releasable', None)
    operation, = await rows(market, BillingOperation, BillingOperation.kind == 'transfer')
    assert operation.key == f'transfer:{payment.id}'


async def test_a_client_is_not_refunded_behind_a_transfer_under_way(market, human_enabled):
    await worker(market)
    await request(market, 'PUT', '/workers/me/payout-details', role='developer', json=DETAILS)
    job_id, _funding, payment = await accepted_work(market)
    await start(market, payment)
    refused = await market.http.post(f'/billing/jobs/{job_id}/refund', headers=market.headers['admin'])
    assert refused.status_code == 409, refused.text


@pytest.mark.parametrize('obstacle', ['closed_account', 'over_allocated', 'absurd_amount'])
async def test_the_checks_of_the_automatic_transfer_apply_before_the_account_is_shown(market, human_enabled,
                                                                                    obstacle):
    from app.models import User
    await worker(market)
    await request(market, 'PUT', '/workers/me/payout-details', role='developer', json=DETAILS)
    _job, funding, payment = await accepted_work(market)
    async with market.db() as db:
        if obstacle == 'closed_account':
            (await db.get(User, market.users['developer'].id)).is_active = False
        else:
            amount = 9000 if obstacle == 'over_allocated' else 10**6
            db.add(PaymentRecord(job_id=payment.job_id, client_user_id=payment.client_user_id,
                                 funding_id=funding.id, gross_amount=amount, platform_fee=0, net_amount=amount,
                                 currency=payment.currency, payment_status='releasable', provider='bank_transfer'))
        await db.commit()
    await start(market, payment, expected=409)
    async with market.db() as db:
        kept = await db.get(PaymentRecord, payment.id)
        assert (kept.payment_status, kept.bank_destination) == ('releasable', None)
    assert await rows(market, AuditLog, AuditLog.action == 'payment.bank_details_viewed') == []


async def test_a_worker_whose_verification_was_withdrawn_is_not_paid_before_review(market, human_enabled):
    from app.models.human import WorkerProfile
    t, sub = await delivered_human_work(market)
    await funding_for(market, t['parent_job_id'])
    async with market.db() as db:
        await db.execute(StripeConnectAccount.__table__.delete())
        await db.commit()
    await request(market, 'PUT', '/workers/me/payout-details', role='developer', json=DETAILS)
    await request(market, 'POST', f"/submissions/{sub['id']}/reviews", expected=201,
                  json={'submission_id': sub['id'], 'decision': 'approved'})
    await request(market, 'POST', f"/jobs/{t['parent_job_id']}/accept")
    payment, = await rows(market, PaymentRecord, PaymentRecord.job_id == uuid.UUID(t['parent_job_id']))
    assert (payment.provider, payment.payment_status) == ('bank_transfer', 'releasable')
    async with market.db() as db:
        (await db.get(WorkerProfile, market.users['developer'].id)).verification_status = 'pending'
        await db.commit()
    refused = await market.http.post(f'/payments/{payment.id}/bank-transfer', headers=market.headers['admin'])
    assert refused.status_code == 409 and 'needs review' in refused.text
    async with market.db() as db:
        (await db.get(WorkerProfile, market.users['developer'].id)).verification_status = 'verified'
        await db.commit()
    assert (await start(market, payment))['iban'] == 'FR7630006000011234567890189'


async def test_bank_details_are_refused_rather_than_stored_without_a_real_key(market, human_enabled, monkeypatch):
    await worker(market)
    from app.services import vault_service
    monkeypatch.setattr(vault_service, 'vault_available', lambda: False)
    await request(market, 'PUT', '/workers/me/payout-details', role='developer', expected=503, json=DETAILS)
    assert await rows(market, PayoutDetails) == []


MOBILE = {'holder_name': 'Awa Traoré', 'method': 'mobile_money', 'wallet': 'orange_money',
          'number': '+223 76 45 75 18'}


async def test_a_worker_is_paid_on_a_mobile_money_wallet(market, human_enabled):
    await worker(market)
    saved = await request(market, 'PUT', '/workers/me/payout-details', role='developer', json=MOBILE)
    assert saved['payout_details']['method'] == 'mobile_money'
    assert saved['payout_details']['iban_masked'] == 'Orange Money •••• 7518'
    assert '76457518' not in str(saved)
    row, = await rows(market, PayoutDetails)
    assert (row.method, row.wallet, row.iban_last4, row.bic) == ('mobile_money', 'orange_money', '7518', None)
    assert '76457518' not in row.iban_encrypted
    _job, _funding, payment = await accepted_work(market)
    assert (payment.provider, payment.payment_status) == ('bank_transfer', 'releasable')
    assert len(await transfer_alerts(market)) == 1
    seen = await start(market, payment)
    assert (seen['method'], seen['wallet'], seen['iban']) == ('mobile_money', 'Orange Money', '+22376457518')
    assert seen['holder_name'] == 'Awa Traoré' and seen['destination'] == 'Orange Money •••• 7518'
    paid = await request(market, 'POST', f'/payments/{payment.id}/bank-transfer/paid', role='admin',
                         json={'reference': 'OM-PP261211.0842.C1'})
    assert paid['payment_status'] == 'paid'
    sent, = [m for m in await rows(market, MailOutbox, MailOutbox.kind == 'worker_payout')
             if m.payload['event'] == 'sent']
    assert sent.payload['last4'] == '7518'
    assert payment.id and (await rows(market, PaymentRecord, PaymentRecord.id == payment.id))[0].bank_destination.startswith('mFR7518:')
    done, = await rows(market, AuditLog, AuditLog.action == 'payment.bank_transfer_paid')
    assert (done.payload_json['method'], done.payload_json['last4']) == ('mobile_money', '7518')


async def test_a_wallet_given_in_place_of_the_displayed_account_is_not_shown_before_release(market, human_enabled):
    await worker(market)
    await request(market, 'PUT', '/workers/me/payout-details', role='developer', json=DETAILS)
    _job, _funding, payment = await accepted_work(market)
    await start(market, payment)
    # Same country and same last four characters, but a wallet: still another destination.
    await request(market, 'PUT', '/workers/me/payout-details', role='developer',
                  json={**MOBILE, 'number': '+33 6 12 34 01 89'})
    seen = await start(market, payment)
    assert seen['changed'] is True and seen['iban'] is None and seen['destination'] == 'FR•• •••• 0189'
    await request(market, 'POST', f'/payments/{payment.id}/bank-transfer/release', role='admin')
    seen = await start(market, payment)
    assert seen['changed'] is False and seen['iban'] == '+33612340189' and seen['method'] == 'mobile_money'


@pytest.mark.parametrize('change,field', [
    ({'number': '12345'}, 'number'), ({'number': 'call me'}, 'number'), ({'number': None}, 'number'),
    ({'wallet': None}, 'wallet'), ({'wallet': 'other'}, 'wallet'), ({'wallet': '<b>x</b>'}, 'wallet'),
    ({'method': 'cash'}, 'method'), ({'holder_name': ' '}, 'holder_name')])
async def test_a_wrong_wallet_is_named_to_the_worker(market, human_enabled, change, field):
    await worker(market)
    answer = await request(market, 'PUT', '/workers/me/payout-details', role='developer', expected=422,
                           json={**MOBILE, **change})
    assert answer['detail'] == {'field': field}
    assert await rows(market, PayoutDetails) == []


@pytest.mark.parametrize('wallet,number,shown', [
    ('wave', '0022177 123 45 67', 'Wave •••• 4567'), ('Djamo', '07 08 09 10 11', 'Djamo •••• 1011'),
    ('m_pesa', '254712345678', 'M-Pesa •••• 5678')])
async def test_any_wallet_service_and_number_format_is_taken(market, human_enabled, wallet, number, shown):
    await worker(market)
    saved = await request(market, 'PUT', '/workers/me/payout-details', role='developer',
                          json={**MOBILE, 'wallet': wallet, 'number': number})
    assert saved['payout_details']['iban_masked'] == shown


async def test_a_worker_moves_from_a_bank_account_to_a_wallet_and_back(market, human_enabled):
    await worker(market)
    await request(market, 'PUT', '/workers/me/payout-details', role='developer', json=DETAILS)
    await request(market, 'PUT', '/workers/me/payout-details', role='developer', json=MOBILE)
    row, = await rows(market, PayoutDetails)
    assert (row.method, row.wallet, row.bic) == ('mobile_money', 'orange_money', None)
    back = await request(market, 'PUT', '/workers/me/payout-details', role='developer', json=DETAILS)
    assert back['payout_details']['method'] == 'iban' and back['payout_details']['wallet'] is None
    assert back['payout_details']['iban_masked'] == 'FR•• •••• 0189'


async def test_another_wallet_ending_in_the_same_digits_is_another_destination(market, human_enabled):
    await worker(market)
    await request(market, 'PUT', '/workers/me/payout-details', role='developer', json=MOBILE)
    _job, _funding, payment = await accepted_work(market)
    assert (await start(market, payment))['iban'] == '+22376457518'
    # Same service, same last four digits, another number: the operator must not pay it unawares.
    await request(market, 'PUT', '/workers/me/payout-details', role='developer',
                  json={**MOBILE, 'number': '+223 66 00 75 18'})
    seen = await start(market, payment)
    assert seen['changed'] is True and seen['iban'] is None
    assert seen['destination'] == 'Mobile money •••• 7518'
    await request(market, 'POST', f'/payments/{payment.id}/bank-transfer/release', role='admin')
    assert (await start(market, payment))['iban'] == '+22366007518'


async def test_a_reservation_made_before_fingerprints_still_matches_its_account(market, human_enabled):
    await worker(market)
    await request(market, 'PUT', '/workers/me/payout-details', role='developer', json=DETAILS)
    _job, _funding, payment = await accepted_work(market)
    await start(market, payment)
    async with market.db() as db:
        row = await db.get(PaymentRecord, payment.id)
        row.bank_destination = 'FR0189'
        await db.commit()
    seen = await start(market, payment)
    assert seen['changed'] is False and seen['iban'] == 'FR7630006000011234567890189'

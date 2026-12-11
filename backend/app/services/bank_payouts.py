"""Accepted work paid by the operator's own bank transfer.

The client's payment is collected and kept on the platform account. A worker with a ready
hosted payout account receives an automatic transfer; any other worker is paid by the
operator on the bank account they declare. That account is asked for when money is due, not
before: a worker can take a mission without it. A payment takes one route only, chosen once
the client has accepted the work, so the same work can never be paid twice.

The operator's transfer happens outside the platform, so the payment is reserved for it first:
displaying the account moves the payment to ``processing`` and notes which account was shown.
From then on no automatic transfer takes the payment, the client cannot be refunded behind it,
and whatever the worker does with their bank details the record names the account really paid.
"""
from __future__ import annotations

import hashlib
import re
from html import escape

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import lazyload

from app.core.config import settings
from app.middleware.audit import log_audit
from app.models import Job, Task, User
from app.models.billing import BillingOperation, PayoutDetails, StripeConnectAccount
from app.models.human import WorkerProfile
from app.models.mail import MailOutbox
from app.models.payment import PaymentRecord
from app.services import vault_service
from app.services.account_email import account_mail_allowed
from app.services.operator_alerts import queue_operator_alert

PROVIDER = "bank_transfer"
PAYMENTS_URL = "https://taskmatch.ai/admin/payments"
WAITING = ("releasable", "blocked", "failed")

# Fixed lengths of the countries a euro transfer reaches; other countries pass on checksum alone.
IBAN_LENGTHS = {
    "AD": 24, "AT": 20, "BE": 16, "BG": 22, "CH": 21, "CY": 28, "CZ": 24, "DE": 22, "DK": 18,
    "EE": 20, "ES": 24, "FI": 18, "FR": 27, "GB": 22, "GI": 23, "GR": 27, "HR": 21, "HU": 28,
    "IE": 22, "IS": 26, "IT": 27, "LI": 21, "LT": 20, "LU": 20, "LV": 21, "MC": 27, "MT": 31,
    "NL": 18, "NO": 15, "PL": 28, "PT": 25, "RO": 24, "SE": 24, "SI": 19, "SK": 24, "SM": 27,
    "VA": 22,
}


# Mobile money services a worker can name; "other" keeps the door open with a free name.
WALLETS = ("orange_money", "wave", "mtn_momo", "moov_money", "airtel_money", "free_money",
           "m_pesa", "other")
WALLET_NAMES = {"orange_money": "Orange Money", "wave": "Wave", "mtn_momo": "MTN MoMo",
                "moov_money": "Moov Money", "airtel_money": "Airtel Money",
                "free_money": "Free Money", "m_pesa": "M-Pesa"}


class InvalidDetails(ValueError):
    """The worker typed something a bank would refuse; the code names the field."""


def enabled() -> bool:
    return bool(settings.BANK_PAYOUTS_ENABLED)


def clean_iban(value: str) -> str:
    iban = re.sub(r"[\s.\-]", "", value or "").upper()
    if not re.fullmatch(r"[A-Z]{2}\d{2}[A-Z0-9]{11,30}", iban):
        raise InvalidDetails("iban")
    expected = IBAN_LENGTHS.get(iban[:2])
    if expected and len(iban) != expected:
        raise InvalidDetails("iban")
    # ISO 13616: move the country and check digits to the end, read letters as 10..35.
    if int("".join(str(int(ch, 36)) for ch in iban[4:] + iban[:4])) % 97 != 1:
        raise InvalidDetails("iban")
    return iban


def clean_holder(value: str) -> str:
    name = " ".join((value or "").split())
    if not 2 <= len(name) <= 140 or re.search(r"[\x00-\x1f<>]", name):
        raise InvalidDetails("holder_name")
    return name


def clean_bic(value: str | None) -> str | None:
    bic = re.sub(r"\s", "", value or "").upper()
    if not bic:
        return None
    if not re.fullmatch(r"[A-Z]{6}[A-Z0-9]{2}(?:[A-Z0-9]{3})?", bic):
        raise InvalidDetails("bic")
    return bic


def clean_wallet(value: str | None) -> str:
    """A listed service, or the name of another one the worker typed."""
    name = " ".join((value or "").split())
    if name in WALLETS and name != "other":
        return name
    if not 2 <= len(name) <= 40 or name == "other" or re.search(r"[\x00-\x1f<>]", name):
        raise InvalidDetails("wallet")
    return name


def clean_number(value: str | None) -> str:
    """A wallet's phone number: digits, with the country prefix when the worker gave it."""
    raw = re.sub(r"[\s.\-()]", "", value or "")
    if raw.startswith("00"):
        raw = "+" + raw[2:]
    if not re.fullmatch(r"\+?\d{8,15}", raw):
        raise InvalidDetails("number")
    return raw


def wallet_name(row: PayoutDetails) -> str:
    return WALLET_NAMES.get(row.wallet or "", row.wallet or "")


def masked(row: PayoutDetails) -> str:
    if row.method == "mobile_money":
        return f"{wallet_name(row)} •••• {row.iban_last4}"
    return f"{row.iban_country}•• •••• {row.iban_last4}"


def summary(row: PayoutDetails | None) -> dict | None:
    """What the worker and the worker list may read back: never the full number."""
    if not row:
        return None
    return {"holder_name": row.holder_name, "iban_masked": masked(row), "bic": row.bic,
            "method": row.method, "wallet": row.wallet, "updated_at": row.updated_at}


async def get(db, user_id) -> PayoutDetails | None:
    return await db.get(PayoutDetails, user_id) if user_id else None


async def waiting(db, user_id, *, lock: bool = False) -> list[PaymentRecord]:
    """Accepted work of this worker the operator has not started to pay."""
    query = (select(PaymentRecord).options(lazyload("*"))
             .where(PaymentRecord.developer_user_id == user_id, PaymentRecord.provider == PROVIDER,
                    PaymentRecord.payment_status == "releasable")
             .order_by(PaymentRecord.created_at))
    if lock:
        # A payment the operator reserves at the same moment is re-read after the lock and left out.
        query = query.with_for_update().execution_options(populate_existing=True)
    return list((await db.execute(query)).scalars())


def _destination(row: PayoutDetails) -> str:
    """What was displayed to the operator: a readable head and a fingerprint of the whole entry.

    The head (method mark, country, last four characters) is all the audit trail and the e-mail
    need. The fingerprint covers the stored entry itself, whose ciphertext changes at every save:
    any later save, even to an account ending in the same characters, is another destination.
    """
    head = ("m" if row.method == "mobile_money" else "") + f"{row.iban_country}{row.iban_last4}"
    entry = "\x1f".join((row.iban_encrypted, row.holder_name, row.bic or "", row.method, row.wallet or ""))
    return head + ":" + hashlib.sha256(entry.encode()).hexdigest()[:24]


def _same_destination(row: PayoutDetails, shown: str) -> bool:
    current = _destination(row)
    # A snapshot taken before fingerprints existed only has its head to compare.
    return current == shown if ":" in shown else current.split(":")[0] == shown


def _snapshot(shown: str) -> tuple[str, str, str]:
    """Method, country and last four characters of a destination displayed earlier."""
    head = shown.split(":")[0]
    if len(head) == 7 and head[0] == "m":
        return "mobile_money", head[1:3], head[3:]
    return "iban", head[:2], head[2:]


def _snapshot_masked(shown: str) -> str:
    method, country, last4 = _snapshot(shown)
    return f"Mobile money •••• {last4}" if method == "mobile_money" else f"{country}•• •••• {last4}"


async def stripe_ready(db, user_id) -> bool:
    account = await db.get(StripeConnectAccount, user_id) if user_id else None
    return bool(account and account.account_id and account.payouts_enabled
                and account.transfers_enabled
                and account.livemode == (settings.STRIPE_MODE == "live"))


def _money(payment: PaymentRecord) -> str:
    return f"{payment.net_amount:.2f} {payment.currency.upper()}"


async def _language(db, user) -> str:
    from app.services.auto_review import _language as chosen

    profile = await db.get(WorkerProfile, user.id)
    return chosen(user, (profile.profile if profile else None) or {})


async def _mail(db, user, event: str, **values) -> None:
    if user and account_mail_allowed(user):
        db.add(MailOutbox(kind="worker_payout", payload={
            "email": user.email, "language": await _language(db, user), "event": event, **values}))


async def save(db, user, holder_name: str, iban: str | None, bic: str | None, *,
               method: str = "iban", wallet: str | None = None,
               number: str | None = None) -> PayoutDetails:
    """Store the account or wallet the worker wants to be paid on. Raises ``InvalidDetails``."""
    if not enabled():
        raise HTTPException(409, "Bank transfer payouts are not offered")
    profile = await db.get(WorkerProfile, user.id)
    if not profile:
        raise HTTPException(409, "Save your worker profile first")
    if method not in ("iban", "mobile_money"):
        raise InvalidDetails("method")
    holder = clean_holder(holder_name)
    if method == "mobile_money":
        service, number, code = clean_wallet(wallet), clean_number(number), None
        country = str((profile.profile or {}).get("country") or "")[:2].upper()
        country = country if re.fullmatch(r"[A-Z]{2}", country) else "ZZ"
    else:
        service, number, code = None, clean_iban(iban or ""), clean_bic(bic)
        country = number[:2]
    if not vault_service.vault_available():
        raise HTTPException(503, "Bank details cannot be stored safely right now")
    row = await db.scalar(
        select(PayoutDetails).where(PayoutDetails.user_id == user.id).with_for_update())
    replaced = row is not None
    if not row:
        row = PayoutDetails(user_id=user.id)
        db.add(row)
    row.holder_name, row.bic = holder, code
    row.method, row.wallet = method, service
    row.iban_encrypted = vault_service.encrypt(number)
    row.iban_country, row.iban_last4 = country, number[-4:]
    await db.flush()
    await db.refresh(row)
    await log_audit(db, actor_type="user", actor_id=str(user.id),
                    action="worker.payout_details_saved", entity_type="payout_details",
                    entity_id=str(user.id),
                    payload={"country": row.iban_country, "last4": row.iban_last4,
                             "method": row.method, "replaced": replaced})
    # The owner of the account hears about every change, wanted or not.
    await _mail(db, user, "details", last4=row.iban_last4)
    await route_waiting(db, user.id)
    # Work accepted before the account was known can be paid now.
    for payment in await waiting(db, user.id):
        await _announce(db, payment)
    return row


async def remove(db, user) -> bool:
    """The worker takes their bank account back. Work still due waits for a new one."""
    row = await db.scalar(
        select(PayoutDetails).where(PayoutDetails.user_id == user.id).with_for_update())
    if not row:
        return False
    await log_audit(db, actor_type="user", actor_id=str(user.id),
                    action="worker.payout_details_removed", entity_type="payout_details",
                    entity_id=str(user.id),
                    payload={"country": row.iban_country, "last4": row.iban_last4})
    await db.delete(row)
    await db.flush()
    return True


async def _announce(db, payment: PaymentRecord) -> None:
    await queue_operator_alert(db, f"bank-transfer-due:{payment.id}",
                               "Un versement par virement est à faire", [
        f"Un client a accepté une mission : {_money(payment)} sont à verser au prestataire, par "
        "virement bancaire ou par mobile money selon ce qu’il a choisi.",
        "La somme a été encaissée sur le compte de la plateforme et le prestataire a indiqué ses "
        "coordonnées de versement.",
        f"À faire : ouvrir {PAYMENTS_URL}, afficher les coordonnées du versement, faire le paiement, "
        "puis enregistrer sa référence. Le prestataire est prévenu à ce moment-là.",
    ])


async def route(db, payment: PaymentRecord) -> bool:
    """Hand an accepted, unpaid allocation to the operator's bank transfer. True when handed."""
    if (not enabled() or payment.provider != "stripe_connect" or payment.transfer_id
            or not payment.funding_id or not payment.developer_user_id
            or payment.payment_status not in WAITING):
        return False
    if (await stripe_ready(db, payment.developer_user_id)
            or not await db.get(WorkerProfile, payment.developer_user_id)):
        return False
    operation = await db.scalar(
        select(BillingOperation).where(BillingOperation.key == f"transfer:{payment.id}")
        .with_for_update())
    if operation:
        if operation.external_started_at or operation.status == "processing":
            # A transfer may already exist at the provider: reconciliation decides, not us.
            return False
        await db.delete(operation)
    payment.provider = PROVIDER
    payment.payment_status = "releasable"
    payment.payout_error = None
    await db.flush()
    await log_audit(db, actor_type="system", actor_id="bank-payouts",
                    action="payment.bank_transfer_due", entity_type="payment",
                    entity_id=str(payment.id),
                    payload={"amount": _money(payment)})
    if await get(db, payment.developer_user_id):
        await _announce(db, payment)
    else:
        # The money is ready before the account is known: ask the worker for it, once.
        user = await db.get(User, payment.developer_user_id, options=[lazyload("*")])
        task = (await db.get(Task, payment.task_id, options=[lazyload("*")])
                if payment.task_id else None)
        await _mail(db, user, "waiting", amount=_money(payment),
                    mission=((task.title if task else "") or "")[:120])
    return True


async def back_to_account(db, user_id) -> int:
    """The worker opened a payout account instead of giving bank details: pay through it.

    Only work the operator cannot have paid yet moves back, that is while no bank account is
    on file to pay it on.
    """
    if not await stripe_ready(db, user_id) or await get(db, user_id):
        return 0
    # Never a payment the operator has started to pay: those are ``processing``.
    rows = await waiting(db, user_id, lock=True)
    for payment in rows:
        payment.provider = "stripe_connect"
        await log_audit(db, actor_type="system", actor_id="bank-payouts",
                        action="payment.bank_transfer_withdrawn", entity_type="payment",
                        entity_id=str(payment.id), payload={"amount": _money(payment)})
    await db.flush()
    return len(rows)


async def route_waiting(db, user_id) -> int:
    """Payments that waited for a payout account once the worker gives bank details."""
    rows = list((await db.execute(
        select(PaymentRecord).options(lazyload("*"))
        .join(Job, Job.id == PaymentRecord.job_id)
        .where(PaymentRecord.developer_user_id == user_id,
               PaymentRecord.provider == "stripe_connect",
               PaymentRecord.payment_status.in_(WAITING), Job.status == "completed")
        .with_for_update(of=PaymentRecord))).scalars())
    return sum([await route(db, payment) for payment in rows])


async def _due(db, payment_id):
    """The locked payment, its job and its funding, or the reason it cannot be paid."""
    from app.services import billing_service as billing

    found = await db.scalar(
        select(PaymentRecord).options(lazyload("*")).where(PaymentRecord.id == payment_id))
    if not found:
        raise HTTPException(404, "Payment not found")
    job = await billing.locked_job(db, found.job_id)
    payment = await db.scalar(
        select(PaymentRecord).options(lazyload("*")).where(PaymentRecord.id == payment_id)
        .with_for_update().execution_options(populate_existing=True))
    if payment.provider != PROVIDER:
        raise HTTPException(409, "This payment is not settled by bank transfer")
    return payment, job


async def _payable(db, payment: PaymentRecord, job):
    """The refusals of the automatic transfer, applied before the operator sends any money."""
    from app.services import billing_service as billing
    from app.services.human_workers import eligibility
    from app.services.stripe_gateway import to_minor

    # Refunded or disputed client money is never paid out; this raises 402 in those cases.
    funding = await billing.require_execution_funding(db, job)
    if (payment.transfer_id or job.status != "completed" or not funding
            or funding.id != payment.funding_id):
        raise HTTPException(409, "This payment is not due: the client must have accepted the work "
                                 "and the payment must not be settled already")
    user = await db.get(User, payment.developer_user_id, options=[lazyload("*")])
    if not user or not user.is_active:
        raise HTTPException(409, "The worker's account or bank details are missing")
    allocations = (await db.execute(
        select(PaymentRecord.net_amount, PaymentRecord.currency)
        .where(PaymentRecord.funding_id == funding.id,
               PaymentRecord.provider.in_(("stripe_connect", PROVIDER))))).all()
    try:
        covered = (all(currency.lower() == funding.currency for _, currency in allocations)
                   and sum(to_minor(value, currency) for value, currency in allocations)
                   <= funding.amount_minor)
    except ValueError:  # an amount or a currency the payment system does not handle
        covered = False
    if not covered:
        raise HTTPException(409, "Payout allocations exceed the client's confirmed payment")
    task = await db.get(Task, payment.task_id, options=[lazyload("*")]) if payment.task_id else None
    if task and task.human_contract_json and await eligibility(
            db, payment.developer_user_id, task, accepting=False):
        raise HTTPException(409, "The worker's verification, consent or profile needs review "
                                 "before this payment")


async def operator_view(db, payment_id, admin) -> dict:
    """Reserve the payment for the operator's transfer and show the account to credit.

    Each display is recorded. Once an account has been shown, a different or missing account is
    not shown in its place: the operator first says whether the transfer left (``mark_paid``)
    or not (``release``).
    """
    payment, job = await _due(db, payment_id)
    if payment.payment_status not in ("releasable", "processing"):
        raise HTTPException(409, "This payment is not due: the client must have accepted the work "
                                 "and the payment must not be settled already")
    row = await get(db, payment.developer_user_id)
    task = await db.get(Task, payment.task_id, options=[lazyload("*")]) if payment.task_id else None
    view = {"payment_id": str(payment.id), "status": "processing",
            "amount": float(payment.net_amount), "currency": payment.currency,
            "label": f"TaskMatch {str(payment.id)[:8]}",
            "mission": (task.title if task else job.title) or "",
            "reference": payment.provider_ref}
    shown = payment.bank_destination if payment.payment_status == "processing" else None
    if shown and (not row or not _same_destination(row, shown)):
        return {**view, "changed": True, "destination": _snapshot_masked(shown),
                "holder_name": None, "iban": None, "bic": None, "details_updated_at": None,
                "method": None, "wallet": None}
    if not row:
        raise HTTPException(409, "The worker has no bank details on file")
    await _payable(db, payment, job)
    try:
        iban = vault_service.decrypt(row.iban_encrypted)
    except Exception as exc:  # a rotated key: the worker has to type the account again
        raise HTTPException(409, "The stored bank details can no longer be read") from exc
    payment.payment_status = "processing"
    payment.bank_destination = _destination(row)
    payment.payout_error = None
    await db.flush()
    await log_audit(db, actor_type="user", actor_id=str(admin.id),
                    action="payment.bank_details_viewed", entity_type="payment",
                    entity_id=str(payment.id),
                    payload={"country": row.iban_country, "last4": row.iban_last4,
                             "method": row.method})
    return {**view, "changed": False, "destination": masked(row),
            "holder_name": row.holder_name, "iban": iban, "bic": row.bic,
            "details_updated_at": row.updated_at,
            # For mobile money ``iban`` carries the wallet's number and ``wallet`` its service.
            "method": row.method, "wallet": wallet_name(row) or None}


async def mark_paid(db, payment_id, admin, reference: str) -> PaymentRecord:
    """Record the transfer the operator has just made. Moves no money by itself."""
    from app.services import billing_service as billing

    reference = " ".join((reference or "").split())
    if not 3 <= len(reference) <= 140:
        raise HTTPException(422, "A transfer reference of 3 to 140 characters is required")
    payment, job = await _due(db, payment_id)
    if payment.payment_status == "paid" and payment.provider_ref == reference:
        return payment
    shown = payment.bank_destination
    if payment.payment_status != "processing" or not shown or payment.transfer_id:
        # Only a payment that passed the checks and whose account was displayed can be recorded.
        raise HTTPException(409, "This payment is not due: the client must have accepted the work "
                                 "and the payment must not be settled already")
    # Refunded or disputed client money is never recorded as paid out; this raises 402.
    funding = await billing.require_execution_funding(db, job)
    if job.status != "completed" or not funding or funding.id != payment.funding_id:
        raise HTTPException(409, "This payment is not due: the client must have accepted the work "
                                 "and the payment must not be settled already")
    payment.payment_status = "paid"
    payment.provider_ref = reference
    payment.payout_error = None
    await db.flush()
    await log_audit(db, actor_type="user", actor_id=str(admin.id),
                    action="payment.bank_transfer_paid", entity_type="payment",
                    entity_id=str(payment.id),
                    payload={"amount": _money(payment), "reference": reference,
                             "method": _snapshot(shown)[0], "country": _snapshot(shown)[1],
                             "last4": _snapshot(shown)[2]})
    user = await db.get(User, payment.developer_user_id, options=[lazyload("*")])
    task = await db.get(Task, payment.task_id, options=[lazyload("*")]) if payment.task_id else None
    await _mail(db, user, "sent", amount=_money(payment), reference=reference,
                last4=_snapshot(shown)[2], mission=((task.title if task else job.title) or "")[:120])
    return payment


async def release(db, payment_id, admin) -> PaymentRecord:
    """The operator did not make the transfer after all: the payment waits again."""
    from app.services import billing_service as billing

    payment, _job = await _due(db, payment_id)
    if payment.payment_status == "releasable":
        return payment
    if payment.payment_status != "processing":
        raise HTTPException(409, "This payment is not due: the client must have accepted the work "
                                 "and the payment must not be settled already")
    payment.payment_status = "releasable"
    payment.bank_destination = None
    await db.flush()
    await log_audit(db, actor_type="user", actor_id=str(admin.id),
                    action="payment.bank_transfer_released", entity_type="payment",
                    entity_id=str(payment.id), payload={"amount": _money(payment)})
    # A worker who meanwhile opened a payout account and withdrew their bank details is paid there.
    await billing.queue_user_payouts(db, payment.developer_user_id)
    return payment


async def announce_dispute(db, *, job_id, task_id=None, final: bool) -> None:
    """A client refuses or contests delivered work: the operator's team decides, nobody else."""
    site = settings.BILLING_SITE_URL.rstrip("/")
    # The mission screen carries the team's two decisions; a whole job is read from its own page.
    page = (f"{site}/human-tasks?view=review&mission={task_id}" if task_id
            else f"{site}/client/jobs/{job_id}")
    await queue_operator_alert(db, f"delivery-contested:{task_id or job_id}",
                               "Litige : un client conteste une livraison", [
        ("Un client a refusé définitivement le travail remis sur une mission payée."
         if final else "Un client conteste le travail remis sur une mission payée."),
        "Son paiement reste sur le compte de la plateforme : rien n’est versé au prestataire ni rendu "
        "au client tant que votre équipe n’a pas tranché.",
        f"À faire : lire la mission, le résultat et le motif ({page}), entendre les deux parties si "
        "besoin, puis décider : donner raison au prestataire en acceptant la livraison à la place du "
        f"client, ce qui ouvre le versement, ou rembourser le client depuis {PAYMENTS_URL}.",
    ])


MAIL = {
    "en": {"waiting": ("Your TaskMatch payment is ready",
                       "The client has accepted the mission “{mission}”: {amount} are waiting for you. Tell us "
                       "where to pay you, bank account or mobile money: open your space, section "
                       "“Verification and payments”. We pay as soon as it is filled in."),
           "details": ("Your TaskMatch payout account was saved",
                       "The account ending in {last4} will now receive your TaskMatch payments. "
                       "If you did not make this change, reply to this message right away."),
           "sent": ("Your TaskMatch payment is on its way",
                    "We have just sent you {amount} for the mission “{mission}”, to the account ending in "
                    "{last4}. Reference: {reference}. A bank transfer usually arrives within one to two "
                    "business days; mobile money is usually immediate.")},
    "fr": {"waiting": ("Votre paiement TaskMatch est prêt",
                       "Le client a accepté la mission « {mission} » : {amount} vous attendent. Indiquez-nous où "
                       "vous verser, compte bancaire ou mobile money : ouvrez votre espace, rubrique "
                       "« Vérification et paiements ». Le paiement part dès que c’est renseigné."),
           "details": ("Vos coordonnées de versement TaskMatch sont enregistrées",
                       "Le compte se terminant par {last4} recevra désormais vos paiements TaskMatch. "
                       "Si vous n’êtes pas à l’origine de ce changement, répondez à ce message sans attendre."),
           "sent": ("Votre paiement TaskMatch est parti",
                    "Nous venons de vous verser {amount} pour la mission « {mission} », sur le compte se "
                    "terminant par {last4}. Référence : {reference}. Un virement bancaire arrive en général "
                    "sous un à deux jours ouvrés ; un envoi par mobile money est en général immédiat.")},
    "es": {"waiting": ("Tu pago de TaskMatch está listo",
                       "El cliente ha aceptado la misión «{mission}»: te esperan {amount}. Indícanos dónde "
                       "pagarte, cuenta bancaria o dinero móvil: abre tu espacio, apartado «Verificación y "
                       "pagos». Pagamos en cuanto esté completo."),
           "details": ("Tu cuenta de cobro de TaskMatch se ha guardado",
                       "La cuenta terminada en {last4} recibirá a partir de ahora tus pagos de "
                       "TaskMatch. Si no has hecho tú este cambio, responde a este mensaje de inmediato."),
           "sent": ("Tu pago de TaskMatch está en camino",
                    "Acabamos de enviarte {amount} por la misión «{mission}», a la cuenta terminada en "
                    "{last4}. Referencia: {reference}. Una transferencia bancaria suele llegar en uno o dos "
                    "días hábiles; el dinero móvil suele ser inmediato.")},
    "pt": {"waiting": ("O seu pagamento TaskMatch está pronto",
                       "O cliente aceitou a missão «{mission}»: {amount} estão à sua espera. Indique-nos onde "
                       "pagar, conta bancária ou dinheiro móvel: abra o seu espaço, secção «Verificação e "
                       "pagamentos». Pagamos assim que estiver preenchido."),
           "details": ("A sua conta de pagamento TaskMatch foi guardada",
                       "A conta terminada em {last4} passa a receber os seus pagamentos TaskMatch. "
                       "Se não fez esta alteração, responda a esta mensagem de imediato."),
           "sent": ("O seu pagamento TaskMatch está a caminho",
                    "Acabámos de lhe enviar {amount} pela missão «{mission}», para a conta terminada em "
                    "{last4}. Referência: {reference}. Uma transferência bancária chega normalmente em um a "
                    "dois dias úteis; o dinheiro móvel é normalmente imediato.")},
    "zh": {"waiting": ("您的 TaskMatch 款项已就绪",
                       "客户已验收任务“{mission}”：{amount} 正等待支付给您。请告诉我们收款方式（银行账户或移动钱包）："
                       "打开您的空间，进入“验证与收款”部分。信息填写后我们立即付款。"),
           "details": ("您的 TaskMatch 收款账户已保存",
                       "尾号为 {last4} 的账户今后将用于接收您的 TaskMatch 款项。"
                       "如果这不是您本人的操作，请立即回复此邮件。"),
           "sent": ("您的 TaskMatch 款项已汇出",
                    "我们刚刚向您尾号为 {last4} 的账户支付了 {amount}，对应任务“{mission}”。"
                    "参考号：{reference}。银行转账通常在一到两个工作日内到账；移动钱包通常即时到账。")},
}


def render_mail(message, data: dict) -> None:
    from app.services.account_email import MAIL_TEXT

    lang = data["language"] if data.get("language") in MAIL else "en"
    event = data.get("event") if data.get("event") in ("sent", "waiting") else "details"
    title, template = MAIL[lang][event]
    body = template.format(last4=data.get("last4", ""), amount=data.get("amount", ""),
                           mission=data.get("mission", ""), reference=data.get("reference", ""))
    copy_hint = MAIL_TEXT[lang][4]
    address = settings.BILLING_SITE_URL.rstrip("/") + f"/human-tasks?view=work&lang={lang}"
    issuer = "TaskMatch · Tauraco SARL · SIREN 879 829 646"
    message["To"] = data["email"]
    message["Subject"] = "TaskMatch | " + title
    message.set_content(f"{issuer}\n\n{title}\n{body}\n\n{copy_hint}\n{address}\n")
    url = escape(address, quote=True)
    message.add_alternative(
        f'<!doctype html><html lang="{lang}"><body>'
        f"<p>{issuer}</p><h1>{escape(title)}</h1><p>{escape(body)}</p>"
        f'<p><a href="{url}">TaskMatch</a></p><p>{escape(copy_hint)}</p>'
        f'<p style="overflow-wrap:anywhere;word-break:break-all">{url}</p>'
        "</body></html>", subtype="html")

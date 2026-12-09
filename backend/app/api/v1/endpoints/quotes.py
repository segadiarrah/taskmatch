"""Quote endpoints — the gate between planning and execution.

TaskMatch prices every job itself and presents that price *before* any agent runs
or any expert is engaged. Nothing executes until the client accepts.
"""

from __future__ import annotations

import uuid
from decimal import Decimal
from typing import Any, Optional

import structlog
from fastapi import APIRouter, BackgroundTasks, Depends, Header, HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import lazyload

from app.core.database import get_db
from app.core.deps import get_current_active_user, require_role
from app.middleware.audit import log_audit
from app.models.agent import Agent
from app.models.assignment import Assignment, AssignmentStatus
from app.models.bid import Bid, BidStatus
from app.models.job import Job, JobStatus
from app.models.quote import ExecutionRoute, Quote, QuoteStatus, TaskQuote
from app.models.task import Task, TaskStatus
from app.models.user import User
from app.schemas.quote import OfferAcceptRequest, QuoteRejectRequest
from app.services import quote_service
from app.services.task_access import load_execution_task, require_task_access

logger: structlog.stdlib.BoundLogger = structlog.get_logger(__name__)

router = APIRouter()


# --------------------------------------------------------------------------- #
#  Access control                                                              #
# --------------------------------------------------------------------------- #


async def _load_owned_job(
    db: AsyncSession, job_id: uuid.UUID, user: User, *, lock: bool = False
) -> Job:
    """Fetch a job the caller is allowed to see, or raise."""
    query = select(Job).options(lazyload("*")).where(Job.id == job_id)
    if lock:
        query = query.with_for_update().execution_options(populate_existing=True)
    job = (await db.execute(query)).scalar_one_or_none()
    if job is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Job not found"
        )
    role = getattr(user.role, "value", str(user.role))
    if job.client_user_id != user.id and role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Not your job"
        )
    return job


# --------------------------------------------------------------------------- #
#  Serialisation                                                               #
# --------------------------------------------------------------------------- #


def _serialise_task_quote(tq: TaskQuote, task: Optional[Task]) -> dict[str, Any]:
    """Client-facing view of one priced line, breakdown included.

    The breakdown is deliberately not hidden: a client who can see the token
    cost, the orchestration fee and the human-equivalent range can judge whether
    the price is fair, which is the whole argument for TaskMatch setting it.
    """
    route = tq.route.value if hasattr(tq.route, "value") else str(tq.route)
    return {
        "id": str(tq.id),
        "task_id": str(tq.task_id) if tq.task_id else None,
        "title": task.title if task else None,
        "task_type": tq.task_type,
        "route": route,
        "complexity": tq.complexity,
        "price": float(tq.price),
        "rationale": tq.rationale,
        "breakdown": {
            "model": tq.model_slug,
            "est_input_tokens": int(tq.est_input_tokens or 0),
            "est_output_tokens": int(tq.est_output_tokens or 0),
            "token_cost": float(tq.token_cost or 0),
            "compute_cost": float(tq.compute_cost or 0),
            "orchestration_fee": float(tq.orchestration_fee or 0),
            "validation_cost": float(tq.validation_cost or 0),
        },
        "human": {
            "hours": tq.human_hours,
            "price_low": float(tq.human_price_low) if tq.human_price_low else None,
            "price_high": float(tq.human_price_high) if tq.human_price_high else None,
            "discipline": tq.discipline,
            "seniority": tq.seniority,
            "accepted_offer": (
                float(tq.accepted_offer) if tq.accepted_offer is not None else None
            ),
        },
    }


async def _serialise_quote(db: AsyncSession, quote: Quote) -> dict[str, Any]:
    """Full quote payload: totals, comparison, and every priced line."""
    task_quotes = list(
        (
            await db.execute(
                select(TaskQuote).options(lazyload("*")).where(TaskQuote.quote_id == quote.id)
            )
        )
        .scalars()
        .all()
    )
    task_ids = [tq.task_id for tq in task_quotes if tq.task_id]
    tasks_by_id: dict[uuid.UUID, Task] = {}
    if task_ids:
        tasks_by_id = {
            t.id: t
            for t in (
                await db.execute(select(Task).options(lazyload("*")).where(Task.id.in_(task_ids)))
            )
            .scalars()
            .all()
        }

    lines = [
        _serialise_task_quote(tq, tasks_by_id.get(tq.task_id) if tq.task_id else None)
        for tq in task_quotes
    ]

    return {
        "id": str(quote.id),
        "job_id": str(quote.job_id),
        "status": quote.status.value
        if hasattr(quote.status, "value")
        else str(quote.status),
        "currency": quote.currency,
        "subtotal": float(quote.subtotal),
        "platform_fee": float(quote.platform_fee),
        "platform_fee_waived": (quote.breakdown_json or {}).get("platform_fee_waived", 0),
        "total": float(quote.total),
        "human_equivalent": {
            "low": float(quote.human_equivalent_low)
            if quote.human_equivalent_low is not None
            else None,
            "high": float(quote.human_equivalent_high)
            if quote.human_equivalent_high is not None
            else None,
        },
        "savings_vs_human": quote.savings_vs_human,
        "valid_until": quote.valid_until.isoformat() if quote.valid_until else None,
        "pricing_version": quote.pricing_version,
        "decided_at": quote.decided_at.isoformat() if quote.decided_at else None,
        "rejection_reason": quote.rejection_reason,
        "actionable": quote.is_actionable,
        "requires_human": any(line["route"] != "llm" for line in lines),
        "tasks": lines,
    }


# --------------------------------------------------------------------------- #
#  Client-facing quote endpoints                                               #
# --------------------------------------------------------------------------- #


@router.get("/{job_id}/quote", summary="Current quote for a job")
async def get_quote(
    job_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db, scope="function"),
) -> dict:
    """Return the price TaskMatch has set for this job, with the full breakdown.

    ``pending`` is true while the job is still being planned and priced — the
    client polls until a quote exists.
    """
    job = await _load_owned_job(db, job_id, current_user)
    quote = await quote_service.current_quote(db, job_id)

    if quote is None:
        return {
            "pending": job.status
            in (JobStatus.submitted, JobStatus.formatted, JobStatus.decomposed),
            "quote": None,
            "job_status": job.status.value
            if hasattr(job.status, "value")
            else str(job.status),
        }

    if quote_service.expire_if_due(quote):
        await db.commit()
        await db.refresh(quote)

    return {
        "pending": False,
        "quote": await _serialise_quote(db, quote),
        "job_status": job.status.value
        if hasattr(job.status, "value")
        else str(job.status),
    }


@router.post("/{job_id}/quote/accept", summary="Accept the quote and start execution")
async def accept_quote(
    job_id: uuid.UUID,
    background_tasks: BackgroundTasks,
    expected_quote_id: uuid.UUID | None = Header(None, alias="X-TaskMatch-Quote-Id"),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db, scope="function"),
) -> dict:
    """Accept the price. This is what releases the job into execution.

    Agent matching, bidding and LLM execution are gated on this call so the
    client approves the estimate before work begins. Settlement is manual.
    """
    job = await _load_owned_job(db, job_id, current_user, lock=True)
    if job.billing_mode != "legacy_manual":
        from app.services.billing_service import create_checkout

        return await create_checkout(db, job, current_user, expected_quote_id)
    if job.status != JobStatus.quoted:
        raise HTTPException(status_code=409, detail="Job is no longer awaiting quote acceptance")
    quote = await quote_service.current_quote(db, job_id)
    if quote is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="No quote for this job"
        )

    if quote_service.expire_if_due(quote):
        await db.commit()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Quote has expired; request a new one before accepting",
        )

    if not quote.is_actionable:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Quote is no longer actionable",
        )

    await quote_service.accept_quote(db, quote)
    await log_audit(
        db,
        actor_type="user",
        actor_id=str(current_user.id),
        action="quote.accepted",
        entity_type="quote",
        entity_id=str(quote.id),
        payload={"job_id": str(job_id), "total": float(quote.total)},
    )
    await db.commit()

    # Execution is deferred: accepting a quote must return immediately, and the
    # pipeline it kicks off is the same one the plan endpoint already polls.
    from app.api.v1.endpoints.jobs import _execute_job  # circular at import time

    background_tasks.add_task(_execute_job, job_id)

    logger.info("quote.accepted", job_id=str(job_id), quote_id=str(quote.id))
    return {
        "job_id": str(job_id),
        "quote_id": str(quote.id),
        "status": "accepted",
        "total": float(quote.total),
        "currency": quote.currency,
    }


@router.post("/{job_id}/quote/reject", summary="Decline the quoted price")
async def reject_quote(
    job_id: uuid.UUID,
    body: QuoteRejectRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db, scope="function"),
) -> dict:
    """Decline the price. Nothing executes and nothing is billed."""
    job = await _load_owned_job(db, job_id, current_user, lock=True)
    from app.services.billing_service import assert_quote_editable
    await assert_quote_editable(db, job)
    quote = await quote_service.current_quote(db, job_id)
    if quote is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="No quote for this job"
        )
    if not quote.is_actionable:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Quote is no longer actionable",
        )

    await quote_service.reject_quote(db, quote, reason=body.reason)
    await log_audit(
        db,
        actor_type="user",
        actor_id=str(current_user.id),
        action="quote.rejected",
        entity_type="quote",
        entity_id=str(quote.id),
        payload={"job_id": str(job_id), "reason": body.reason[:500]},
    )
    await db.commit()

    return {"job_id": str(job_id), "quote_id": str(quote.id), "status": "rejected"}


@router.post("/{job_id}/quote/refresh", summary="Re-price the job")
async def refresh_quote(
    job_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db, scope="function"),
) -> dict:
    """Issue a new quote, superseding the current one.

    Used after a rejected or expired quote, or when the client changed the
    delivery mode — an installation costs more than a document.
    """
    job = await _load_owned_job(db, job_id, current_user, lock=True)
    from app.services.billing_service import assert_quote_editable
    await assert_quote_editable(db, job)
    if job.status in (
        JobStatus.bidding,
        JobStatus.cancelled,
        JobStatus.in_progress,
        JobStatus.under_review,
        JobStatus.client_review,
        JobStatus.completed,
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot re-price a job that is already executing",
        )

    try:
        quote = await quote_service.create_quote_for_job(db, job_id)
    except quote_service.PricingUnavailable as exc:
        logger.error("quote.refresh_unavailable", job_id=str(job_id), error=str(exc))
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=quote_service.PRICING_UNAVAILABLE_PUBLIC,
        ) from exc
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail=str(exc)
        ) from exc

    await log_audit(
        db,
        actor_type="user",
        actor_id=str(current_user.id),
        action="quote.refreshed",
        entity_type="quote",
        entity_id=str(quote.id),
        payload={"job_id": str(job_id), "total": float(quote.total)},
    )
    await db.commit()
    await db.refresh(quote)
    return {"quote": await _serialise_quote(db, quote)}


# --------------------------------------------------------------------------- #
#  Expert-facing offer endpoints                                               #
# --------------------------------------------------------------------------- #


@router.get("/offers/{task_id}", summary="Price range offered to a human expert")
async def get_offer(
    task_id: uuid.UUID,
    current_user: User = Depends(require_role("agent_developer", "admin")),
    db: AsyncSession = Depends(get_db, scope="function"),
) -> dict:
    """What a human expert is offered for a task, and on what basis.

    The expert sees a band, not an auction: TaskMatch has already arbitrated what
    the work is worth, and the expert decides whether to take it.

    Restricted to experts and admins: the payload carries the full task brief,
    which is another client's confidential material.
    """
    task = (
        await db.execute(select(Task).where(Task.id == task_id))
    ).scalar_one_or_none()
    if task is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Task not found"
        )
    await require_task_access(db, task, current_user, include_open=True)

    tq = (
        await db.execute(
            select(TaskQuote)
            .where(TaskQuote.task_id == task_id)
            .order_by(TaskQuote.created_at.desc())
            .limit(1)
        )
    ).scalar_one_or_none()
    if tq is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="This task has not been priced yet",
        )

    route = tq.route.value if hasattr(tq.route, "value") else str(tq.route)
    if route == ExecutionRoute.llm.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This task is routed to an AI agent, not a human expert",
        )

    quote = await db.get(Quote, tq.quote_id)
    return {
        "task_id": str(task_id),
        "title": task.title,
        "description": task.description,
        "task_type": tq.task_type,
        "complexity": tq.complexity,
        "route": route,
        "estimated_hours": tq.human_hours,
        "discipline": tq.discipline,
        "seniority": tq.seniority,
        "range": {
            "low": float(tq.human_price_low) if tq.human_price_low else None,
            "high": min(float(tq.human_price_high or 0), float(task.budget or 0)),
            "currency": quote.currency,
        },
        "rationale": tq.rationale,
        "taken": tq.accepted_offer is not None,
    }


@router.post("/offers/{task_id}/accept", summary="Expert accepts a task at a price")
async def accept_offer(
    task_id: uuid.UUID,
    body: OfferAcceptRequest,
    current_user: User = Depends(require_role("agent_developer", "admin")),
    db: AsyncSession = Depends(get_db, scope="function"),
) -> dict:
    """Accept a human-routed task at a price inside the quoted range.

    Restricted to experts and admins — claiming work is not something a client
    (their own or anyone else's) may do.
    """
    job, task = await load_execution_task(db, task_id)
    if task.status != TaskStatus.open_for_bids or job.status not in (JobStatus.bidding, JobStatus.in_progress):
        raise HTTPException(status_code=409, detail="This task is not open for assignment")
    agents_query = select(Agent).where(Agent.developer_user_id == current_user.id, Agent.status == "active")
    if body.agent_id is not None:
        agents_query = agents_query.where(Agent.id == body.agent_id)
    agents = list((await db.execute(agents_query)).scalars())
    if len(agents) != 1:
        raise HTTPException(status_code=422, detail="Choose one of your active agents or expert profiles")
    agent = agents[0]
    tq = (
        await db.execute(
            select(TaskQuote)
            .where(TaskQuote.task_id == task_id)
            .order_by(TaskQuote.created_at.desc())
            .limit(1)
        )
    ).scalar_one_or_none()
    if tq is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="This task has not been priced yet",
        )
    quote = await db.get(Quote, tq.quote_id)
    if quote.status != QuoteStatus.accepted:
        raise HTTPException(status_code=409, detail="The client must accept this quote first")

    route = tq.route.value if hasattr(tq.route, "value") else str(tq.route)
    if route == ExecutionRoute.llm.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This task is routed to an AI agent, not a human expert",
        )

    from app.services.human_workers import require_eligible_executor
    await require_eligible_executor(db, task, agent.id)

    low = float(tq.human_price_low or 0)
    high = min(float(tq.human_price_high or 0), float(task.budget or 0))
    if low <= 0 or not (low - 0.01 <= body.price <= high + 0.01):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Price must be between {low} and {high} {quote.currency} within the accepted task budget",
        )

    # Claim the offer atomically. Reading `accepted_offer`, deciding it is free
    # and then writing it lets two experts racing on the same task both pass the
    # check; the UPDATE ... WHERE accepted_offer IS NULL lets exactly one win.
    claimed = await db.execute(
        update(TaskQuote)
        .where(TaskQuote.id == tq.id, TaskQuote.accepted_offer.is_(None))
        .values(
            accepted_offer=Decimal(str(round(body.price, 2))),
            accepted_by_user_id=current_user.id,
        )
    )
    if claimed.rowcount == 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Offer already taken"
        )
    bid = Bid(id=uuid.uuid4(), task_id=task.id, agent_id=agent.id, price=body.price,
              eta_hours=max(tq.human_hours or 1, 0.1), confidence_score=1,
              status=BidStatus.selected, proposal_text="Expert accepted the quoted offer")
    db.add(bid)
    await db.flush()
    assignment = Assignment(id=uuid.uuid4(), task_id=task.id, agent_id=agent.id,
                            bid_id=bid.id, status=AssignmentStatus.active)
    db.add(assignment)
    task.status = TaskStatus.assigned
    job.status = JobStatus.in_progress
    await db.flush()

    await log_audit(
        db,
        actor_type="user",
        actor_id=str(current_user.id),
        action="offer.accepted",
        entity_type="task",
        entity_id=str(task_id),
        payload={"price": body.price, "range": [low, high]},
    )
    await db.commit()

    logger.info(
        "offer.accepted",
        task_id=str(task_id),
        user_id=str(current_user.id),
        price=body.price,
    )
    return {
        "task_id": str(task_id),
        "assignment_id": str(assignment.id),
        "agent_id": str(agent.id),
        "accepted_price": body.price,
        "currency": quote.currency,
    }

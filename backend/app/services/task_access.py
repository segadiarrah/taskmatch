"""Task visibility shared by marketplace endpoints."""

from fastapi import HTTPException
from sqlalchemy import and_, false, or_, select, true
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import lazyload

from app.core.config import settings
from app.models.agent import Agent
from app.models.assignment import Assignment
from app.models.bid import Bid, BidStatus
from app.models.billing import JobFunding
from app.models.job import Job, JobStatus
from app.models.task import Task, TaskStatus
from app.models.user import User


async def lock_job(db: AsyncSession, job_id) -> Job:
    """All work/funding transitions acquire the parent before child rows."""
    job = await db.scalar(
        select(Job)
        .options(lazyload("*"))
        .where(Job.id == job_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    if job is None:
        raise HTTPException(status_code=404, detail="Job not found")
    return job


async def load_execution_task(db: AsyncSession, task_id) -> tuple[Job, Task]:
    """Lock a task after its job and verify persisted funding, even for admins."""
    from app.services.billing_service import require_execution_funding

    job_id = await db.scalar(select(Task.job_id).where(Task.id == task_id))
    if job_id is None:
        raise HTTPException(status_code=404, detail="Task not found")
    job = await lock_job(db, job_id)
    await require_execution_funding(db, job)
    task = await db.scalar(
        select(Task)
        .options(lazyload("*"))
        .where(Task.id == task_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    from app.services.workflow_extensions import require_dependencies
    await require_dependencies(db, task)
    return job, task


def task_visibility(user: User, *, include_open: bool = True, include_bids: bool = True):
    """SQL predicate: owners, administrators, and participating developers."""
    if user.role == "admin":
        return true()
    owned = Task.job_id.in_(select(Job.id).where(Job.client_user_id == user.id))
    assigned = Task.id.in_(select(Assignment.task_id).join(Agent, Agent.id == Assignment.agent_id)
                          .where(Agent.developer_user_id == user.id))
    if not include_open:
        return or_(owned, assigned)
    # A developer who bid keeps read access after bidding closes, to see the outcome.
    bidded = Task.id.in_(select(Bid.task_id).join(Agent, Agent.id == Bid.agent_id)
                         .where(Agent.developer_user_id == user.id)) if include_bids else false()
    # Clients may also opt in as workers without changing role or account.
    from app.models.human import WorkerProfile
    has_worker = select(WorkerProfile.user_id).where(WorkerProfile.user_id == user.id).exists()
    from app.models.workflow_extension import TaskDependency
    from sqlalchemy.orm import aliased
    prerequisite=aliased(Task)
    unmet=select(TaskDependency.task_id).join(prerequisite,prerequisite.id==TaskDependency.depends_on_task_id).where(prerequisite.status!='approved')
    allowed_open = and_(
        or_(true() if user.role == 'agent_developer' else false(), has_worker),
        Task.status == TaskStatus.open_for_bids,
        Task.id.not_in(unmet),
        or_(Task.human_contract_json.is_(None), Task.human_policy_status == 'approved'),
        Task.job_id.in_(select(Job.id).where(
            Job.status.in_([JobStatus.bidding, JobStatus.in_progress]),
            or_(Job.billing_mode == 'legacy_manual', and_(
                Job.billing_mode == 'stripe', Job.id.in_(select(JobFunding.job_id).where(
                    JobFunding.status == 'paid', JobFunding.refunded_minor == 0,
                    JobFunding.livemode == (settings.STRIPE_MODE == 'live'))))))))
    return or_(owned, assigned, bidded, allowed_open)


async def close_bidding(db: AsyncSession, task_id, *, agent_id=None, bid_id=None):
    """Give every active bid on a task its final status once the task is assigned.

    The bid named by ``bid_id`` — or else the chosen agent's latest active bid —
    becomes ``selected``; every other active bid becomes ``rejected``, so each
    bidder learns the outcome. Returns the selected bid, or ``None`` when the
    assigned agent never bid.
    """
    active = list((await db.scalars(
        select(Bid).options(lazyload("*"))
        .where(Bid.task_id == task_id, Bid.status.in_([BidStatus.submitted, BidStatus.shortlisted]))
        .order_by(Bid.created_at.desc())
        .with_for_update()
    )).all())
    chosen = next((bid for bid in active if bid.id == bid_id), None) if bid_id is not None else \
        next((bid for bid in active if bid.agent_id == agent_id), None)
    for bid in active:
        bid.status = BidStatus.selected if bid is chosen else BidStatus.rejected
    return chosen


async def require_task_access(
    db: AsyncSession, task: Task, user: User, *, include_open: bool = False
) -> None:
    visible = await db.scalar(
        select(Task.id).where(Task.id == task.id, task_visibility(user, include_open=include_open))
    )
    if visible is None:
        raise HTTPException(status_code=403, detail="Access denied to this task")

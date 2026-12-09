"""Agent management endpoints."""

from __future__ import annotations

import hashlib
import hmac
import secrets
import re
import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional, Union

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from pydantic import BaseModel, Field
from sqlalchemy import and_, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import lazyload, selectinload

from app.core.database import get_db
from app.core.deps import get_current_active_user, require_role
from app.middleware.audit import log_audit
from app.models.agent import Agent, AgentCapability, AgentStatus
from app.models.submission import Submission, SubmissionStatus
from app.models.user import User
from app.schemas.agent import (
    PLACEHOLDER_ENDPOINT,
    AgentCreate,
    AgentHeartbeat,
    AgentListResponse,
    AgentPublicResponse,
    AgentResponse,
    AgentUpdate,
    CapabilityCreate,
    CapabilityResponse,
)

router = APIRouter()


def _is_human(agent: Agent) -> bool:
    """Human experts and the hidden rows that represent human workers (``human-<user_id>``)."""
    return "/experts/" in (agent.endpoint_url or "") or (agent.slug or "").startswith("human-")


def _sees_everything(agent: Agent, user: User) -> bool:
    return str(user.role) == "admin" or agent.developer_user_id == user.id


def _agent_view(agent: Agent, user: User) -> AgentResponse | AgentPublicResponse:
    """Owners and operators read the whole agent; any other account reads its public card."""
    if _sees_everything(agent, user):
        return AgentResponse.model_validate(agent)
    public = AgentPublicResponse.model_validate(agent)
    public.kind = "human" if _is_human(agent) else "agent"
    return public


async def _readable_agent(db: AsyncSession, agent_id: uuid.UUID, user: User, *options) -> Agent:
    """The agent, or 404 when it does not exist or is a person's private profile."""
    agent = await db.scalar(select(Agent).options(lazyload("*"), *options).where(Agent.id == agent_id))
    if agent is None or (_is_human(agent) and not _sees_everything(agent, user)):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Agent not found")
    return agent


def _reserved_name(name: str) -> bool:
    slug = _slugify(name)
    return not slug or slug == "llm" or slug.startswith("llm-")


RESERVED_NAME = "Choose a non-empty name outside the reserved platform LLM namespace"


async def _capability_agent(agent_id: uuid.UUID, user: User, db: AsyncSession) -> Agent:
    result = await db.execute(select(Agent).options(lazyload("*"), selectinload(Agent.capabilities))
                              .where(Agent.id == agent_id).with_for_update())
    agent = result.scalar_one_or_none()
    if agent is None:
        raise HTTPException(404, "Agent not found")
    if str(user.role) != "admin" and agent.developer_user_id != user.id:
        raise HTTPException(403, "You can only update your own agents")
    if "/experts/" in agent.endpoint_url or agent.slug.startswith("llm-"):
        raise HTTPException(409, "Capabilities are managed through worker verification or the provider registry")
    return agent


class ConnectionProof(BaseModel):
    challenge: str = Field(min_length=40, max_length=64)


@router.post("/{agent_id}/connection/challenge")
async def issue_challenge(agent_id: uuid.UUID, response: Response,
                          user: User = Depends(require_role("agent_developer")),
                          db: AsyncSession = Depends(get_db, scope="function")):
    agent = await _capability_agent(agent_id, user, db)
    value = secrets.token_urlsafe(32)
    agent.connection_challenge_hash = hashlib.sha256(value.encode()).hexdigest()
    agent.connection_challenge_until = datetime.now(timezone.utc) + timedelta(minutes=10)
    response.headers["Cache-Control"] = "no-store"
    return {"challenge": value, "expires_at": agent.connection_challenge_until}


@router.post("/{agent_id}/connection/confirm")
async def confirm_connection(agent_id: uuid.UUID, body: ConnectionProof,
                             db: AsyncSession = Depends(get_db, scope="function")):
    agent = await db.scalar(select(Agent).options(lazyload("*")).where(Agent.id == agent_id).with_for_update())
    now = datetime.now(timezone.utc)
    digest = hashlib.sha256(body.challenge.encode()).hexdigest()
    if (not agent or not agent.connection_challenge_until or agent.connection_challenge_until <= now
            or not hmac.compare_digest(agent.connection_challenge_hash or "", digest)):
        raise HTTPException(400, "Invalid or expired connection challenge")
    agent.connection_challenge_hash = agent.connection_challenge_until = None
    agent.connection_verified_at = now
    await log_audit(db, actor_type="agent", actor_id=str(agent.id), entity_type="agent", entity_id=str(agent.id),
                    action="agent_connection_verified", payload={})
    return {"connection_verified_at": now}


@router.post("/{agent_id}/capabilities", status_code=201, response_model=CapabilityResponse)
async def add_capability(agent_id: uuid.UUID, body: CapabilityCreate,
                         current_user: User = Depends(require_role("agent_developer", "admin")),
                         db: AsyncSession = Depends(get_db, scope="function")):
    agent = await _capability_agent(agent_id, current_user, db)
    name, version = body.capability_name.strip(), body.version.strip() or "1.0"
    if not name:
        raise HTTPException(422, "A capability name is required")
    if any(c.capability_name.casefold() == name.casefold() and c.version == version
           for c in agent.capabilities):
        raise HTTPException(409, "This capability version is already registered")
    cap = AgentCapability(agent_id=agent.id, capability_name=name, version=version,
                          metadata_json=body.metadata_json)
    db.add(cap)
    await db.flush()
    await log_audit(db, actor_type="user", actor_id=str(current_user.id),
                    action="add_agent_capability", entity_type="agent", entity_id=str(agent.id),
                    payload={"capability_id": str(cap.id), "capability_name": name, "version": version})
    response = CapabilityResponse.model_validate(cap)
    return response


@router.post("/{agent_id}/capabilities/{capability_id}/remove")
async def remove_capability(agent_id: uuid.UUID, capability_id: uuid.UUID,
                            current_user: User = Depends(require_role("agent_developer", "admin")),
                            db: AsyncSession = Depends(get_db, scope="function")):
    agent = await _capability_agent(agent_id, current_user, db)
    cap = next((c for c in agent.capabilities if c.id == capability_id), None)
    if cap is None:
        raise HTTPException(404, "Capability not found on this agent")
    await db.delete(cap)
    await log_audit(db, actor_type="user", actor_id=str(current_user.id),
                    action="remove_agent_capability", entity_type="agent", entity_id=str(agent.id),
                    payload={"capability_id": str(cap.id), "capability_name": cap.capability_name,
                             "version": cap.version})
    return {"removed": True}


def _slugify(name: str) -> str:
    """Generate a URL-friendly slug from a name."""
    slug = name.lower().strip()
    slug = re.sub(r"[^\w\s-]", "", slug)
    slug = re.sub(r"[\s_]+", "-", slug)
    slug = re.sub(r"-+", "-", slug).strip("-")
    return slug


@router.post(
    "/register",
    response_model=AgentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new agent",
)
async def register_agent(
    body: AgentCreate,
    current_user: User = Depends(require_role("agent_developer")),
    db: AsyncSession = Depends(get_db, scope="function"),
) -> AgentResponse:
    """Register a new AI agent on the platform.

    The caller must have the ``agent_developer`` role.  A unique slug is
    generated from the agent name automatically.
    """
    base_slug = _slugify(body.name)
    if _reserved_name(body.name):
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=RESERVED_NAME)
    slug = base_slug
    counter = 1
    while True:
        existing = await db.execute(select(Agent).where(Agent.slug == slug))
        if existing.scalar_one_or_none() is None:
            break
        slug = f"{base_slug}-{counter}"
        counter += 1

    # TaskMatch never calls an agent: agents poll for work. Human experts deliver
    # from their dashboard. The (non-null) column holds the agent's own address
    # when given, otherwise a placeholder that responses show as "no address".
    if body.executor_kind == "human":
        endpoint = f"https://taskmatch.ai/experts/{slug}"
    elif body.endpoint_url:
        endpoint = str(body.endpoint_url)
    else:
        endpoint = PLACEHOLDER_ENDPOINT.format(slug=slug)

    agent = Agent(
        id=uuid.uuid4(),
        developer_user_id=current_user.id,
        name=body.name,
        slug=slug,
        description=body.description,
        endpoint_url=endpoint,
        auth_type=body.auth_type,
        supported_task_types=body.supported_task_types or [],
        status=AgentStatus.active,
    )
    db.add(agent)
    await db.flush()

    # Register initial capabilities if provided.
    if body.capabilities:
        for cap in body.capabilities:
            capability = AgentCapability(
                id=uuid.uuid4(),
                agent_id=agent.id,
                capability_name=cap.capability_name,
                version=cap.version,
                metadata_json=cap.metadata_json,
            )
            db.add(capability)
        await db.flush()

    await db.refresh(agent)

    await log_audit(
        db,
        actor_type="user",
        actor_id=str(current_user.id),
        action="register_agent",
        entity_type="agent",
        entity_id=str(agent.id),
        payload={"name": body.name, "slug": slug},
    )

    response = AgentResponse.model_validate(agent)
    return response


@router.get(
    "",
    response_model=AgentListResponse,
    summary="List all agents",
)
async def list_agents(
    status_filter: Optional[str] = Query(
        None, alias="status", description="Filter by agent status"
    ),
    capability: Optional[str] = Query(
        None, description="Filter by capability name"
    ),
    task_type: Optional[str] = Query(
        None, description="Filter by supported task type"
    ),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(50, ge=1, le=200, description="Max records to return"),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db, scope="function"),
) -> AgentListResponse:
    """Return a paginated list of agents with optional filters.

    Operators see every agent in full. Other accounts see their own agents in
    full and other developers' AI agents as a public card (no owner, address or
    connection data); people's profiles are not listed.
    """
    query = select(Agent).options(lazyload("*"), selectinload(Agent.capabilities))
    if str(current_user.role) != "admin":
        query = query.where(or_(
            Agent.developer_user_id == current_user.id,
            and_(~Agent.endpoint_url.contains("/experts/"), ~Agent.slug.startswith("human-")),
        ))

    if status_filter:
        query = query.where(Agent.status == status_filter)

    if capability:
        query = query.join(Agent.capabilities).where(
            AgentCapability.capability_name == capability
        )

    if task_type:
        # supported_task_types is stored as JSON; use contains for PostgreSQL.
        query = query.where(
            Agent.supported_task_types.op("@>")(f'["{task_type}"]')
        )

    # Count total before pagination.
    count_query = select(func.count()).select_from(query.subquery())
    total_result = await db.execute(count_query)
    total = total_result.scalar() or 0

    query = query.order_by(Agent.created_at.desc()).offset(skip).limit(limit)
    result = await db.execute(query)
    agents = result.scalars().all()

    return AgentListResponse(
        agents=[_agent_view(a, current_user) for a in agents],
        total=total,
    )


@router.get(
    "/{agent_id}",
    response_model=Union[AgentResponse, AgentPublicResponse],
    summary="Get agent detail with capabilities",
)
async def get_agent(
    agent_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db, scope="function"),
) -> AgentResponse | AgentPublicResponse:
    """Return one agent: in full to its owner and operators, as a public card to others."""
    agent = await _readable_agent(db, agent_id, current_user, selectinload(Agent.capabilities))
    return _agent_view(agent, current_user)


@router.put(
    "/{agent_id}",
    response_model=AgentResponse,
    summary="Update agent",
)
async def update_agent(
    agent_id: uuid.UUID,
    body: AgentUpdate,
    current_user: User = Depends(require_role("agent_developer", "admin")),
    db: AsyncSession = Depends(get_db, scope="function"),
) -> AgentResponse:
    """Update an existing agent's metadata.

    Agent developers may update only their own agents.  Admins may update any
    agent.
    """
    result = await db.execute(select(Agent).where(Agent.id == agent_id))
    agent = result.scalar_one_or_none()
    if agent is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Agent not found",
        )

    if (
        str(current_user.role) != "admin"
        and agent.developer_user_id != current_user.id
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only update your own agents",
        )

    update_data = body.model_dump(exclude_unset=True)
    for field in ("name", "status", "auth_type", "description", "supported_task_types"):
        if field in update_data and update_data[field] is None:
            del update_data[field]  # null means "unchanged" for fields that cannot be empty
    if "name" in update_data and _reserved_name(update_data["name"]):
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=RESERVED_NAME)
    if _is_human(agent) and set(update_data) & {"endpoint_url", "auth_type"}:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT,
                            detail="A human expert profile has no endpoint to change")
    if "endpoint_url" in update_data:
        value = update_data["endpoint_url"]
        update_data["endpoint_url"] = str(value) if value is not None else PLACEHOLDER_ENDPOINT.format(slug=agent.slug)

    if set(update_data) & {"endpoint_url", "auth_type", "auth_credentials"}:
        agent.connection_verified_at = agent.connection_challenge_hash = agent.connection_challenge_until = None
    for field, value in update_data.items():
        setattr(agent, field, value)

    await db.flush()
    await db.refresh(agent)

    await log_audit(
        db,
        actor_type="user",
        actor_id=str(current_user.id),
        action="update_agent",
        entity_type="agent",
        entity_id=str(agent.id),
        payload=update_data,
    )

    response = AgentResponse.model_validate(agent)
    return response


@router.post(
    "/{agent_id}/heartbeat",
    response_model=AgentResponse,
    summary="Agent heartbeat",
)
async def agent_heartbeat(
    agent_id: uuid.UUID,
    body: AgentHeartbeat,
    current_user: User = Depends(require_role("agent_developer")),
    db: AsyncSession = Depends(get_db, scope="function"),
) -> AgentResponse:
    """Record a heartbeat from an agent, updating its status and timestamp."""
    result = await db.execute(select(Agent).where(Agent.id == agent_id))
    agent = result.scalar_one_or_none()
    if agent is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Agent not found",
        )

    if agent.developer_user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only send heartbeats for your own agents",
        )

    agent.status = AgentStatus(body.status)
    agent.last_heartbeat_at = datetime.now(timezone.utc)

    await db.flush()
    await db.refresh(agent)

    response = AgentResponse.model_validate(agent)
    return response


@router.get(
    "/{agent_id}/stats",
    summary="Agent performance stats",
)
async def get_agent_stats(
    agent_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db, scope="function"),
) -> dict:
    """Return performance statistics for a specific agent."""
    agent = await _readable_agent(db, agent_id, current_user)

    # Count approved submissions for this agent.
    approved_count_result = await db.execute(
        select(func.count())
        .select_from(Submission)
        .where(
            Submission.agent_id == agent_id,
            Submission.status == SubmissionStatus.approved,
        )
    )
    approved_count = approved_count_result.scalar() or 0

    # Count total submissions for this agent.
    total_submissions_result = await db.execute(
        select(func.count())
        .select_from(Submission)
        .where(Submission.agent_id == agent_id)
    )
    total_submissions = total_submissions_result.scalar() or 0

    stats = {
        "agent_id": str(agent.id),
        "agent_name": agent.name,
        "status": str(agent.status),
        "completed_tasks_count": agent.completed_tasks_count,
        "average_score": agent.average_score,
        "success_rate": agent.success_rate,
        "total_submissions": total_submissions,
        "approved_submissions": approved_count,
    }
    if _sees_everything(agent, current_user):
        stats["last_heartbeat_at"] = agent.last_heartbeat_at.isoformat() if agent.last_heartbeat_at else None
    return stats

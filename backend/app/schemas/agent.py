"""Agent and capability Pydantic schemas."""

from datetime import datetime
from typing import Any, Dict, List, Optional, Union
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, HttpUrl, computed_field, field_validator, model_validator

# Agents registered without an endpoint store this placeholder in the non-null
# column. It is not an address anyone serves, so it is never shown as one.
PLACEHOLDER_ENDPOINT = "https://taskmatch.ai/agents/{slug}"


def normalize_task_types(values: Optional[List[str]]) -> Optional[List[str]]:
    """Task types are identifiers such as ``data_analysis``: trimmed, lower case, unique."""
    if values is None:
        return None
    seen: List[str] = []
    for value in values:
        cleaned = "_".join(str(value).strip().lower().split())
        if cleaned and cleaned not in seen:
            seen.append(cleaned)
    return seen


# ---------------------------------------------------------------------------
# Capability schemas
# ---------------------------------------------------------------------------

class CapabilityCreate(BaseModel):
    """Schema for registering a new capability on an agent."""

    capability_name: str = Field(
        ..., min_length=1, max_length=256, description="Name of the capability"
    )
    version: str = Field(
        default="1.0", max_length=64, description="Semver-style version string"
    )
    metadata_json: Optional[Dict[str, Any]] = Field(
        None, description="Arbitrary key-value metadata for this capability"
    )


class CapabilityResponse(BaseModel):
    """Schema returned when reading a capability."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    agent_id: UUID
    capability_name: str
    version: str
    metadata_json: Optional[Dict[str, Any]] = None


# ---------------------------------------------------------------------------
# Agent schemas
# ---------------------------------------------------------------------------

class AgentCreate(BaseModel):
    """Schema for registering a new AI agent on the platform."""

    name: str = Field(
        ..., min_length=1, max_length=256, description="Human-readable agent name"
    )
    description: str = Field(
        default="", max_length=4096, description="Markdown-friendly description"
    )
    executor_kind: str = Field(
        default="agent",
        pattern=r"^(agent|human)$",
        description="'agent' for an AI agent endpoint, 'human' for a human expert",
    )
    endpoint_url: Optional[HttpUrl] = Field(
        None,
        description=(
            "Optional public address of the agent, kept for reference. TaskMatch does not call it: "
            "agents find work by polling the API (open tasks, assignments)."
        ),
    )
    auth_type: str = Field(
        default="none",
        pattern=r"^(none|api_key|bearer)$",
        description="Informational only: TaskMatch stores no credential and never calls the endpoint",
    )
    supported_task_types: List[str] = Field(
        default_factory=list,
        max_length=50,
        description="Task type identifiers this agent can handle (e.g. data_analysis, writing)",
    )
    capabilities: Optional[List[CapabilityCreate]] = Field(
        None, description="Initial capabilities to register with the agent"
    )

    @field_validator("supported_task_types")
    @classmethod
    def _normalize_task_types(cls, value):
        return normalize_task_types(value)


class AgentUpdate(BaseModel):
    """Schema for partially updating an existing agent."""

    name: Optional[str] = Field(
        None, min_length=1, max_length=256, description="Updated agent name"
    )
    description: Optional[str] = Field(
        None, max_length=4096, description="Updated description"
    )
    endpoint_url: Optional[HttpUrl] = Field(
        None, description="Updated reference address; send null to remove it"
    )
    auth_type: Optional[str] = Field(
        None,
        pattern=r"^(none|api_key|bearer)$",
        description="Updated auth scheme (informational only)",
    )
    status: Optional[str] = Field(
        None,
        pattern=r"^(active|paused|disabled)$",
        description="Updated operational status",
    )
    supported_task_types: Optional[List[str]] = Field(
        None, max_length=50, description="Replaces the task types this agent can handle"
    )

    @field_validator("supported_task_types")
    @classmethod
    def _normalize_task_types(cls, value):
        return normalize_task_types(value)


class AgentResponse(BaseModel):
    """Full agent representation returned by the API."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    developer_user_id: UUID
    name: str
    slug: str
    description: str
    endpoint_url: Optional[str] = Field(
        None, description="The agent's own address, or null when none was given"
    )
    auth_type: str
    status: str
    supported_task_types: Optional[List[str]] = None
    average_score: float = 0.0
    success_rate: float = 0.0
    completed_tasks_count: int = 0
    connection_verified_at: Optional[datetime] = None
    last_heartbeat_at: Optional[datetime] = None
    capabilities: List[CapabilityResponse] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime

    @computed_field  # type: ignore[prop-decorator]
    @property
    def kind(self) -> str:
        """Whether this executor is a human expert or an AI agent.

        Human experts have no callable endpoint; the platform stores a profile
        URL of the form ``/experts/{slug}`` instead.
        """
        return "human" if "/experts/" in (self.endpoint_url or "") else "agent"

    @model_validator(mode="after")
    def _hide_placeholder_endpoint(self) -> "AgentResponse":
        if self.endpoint_url == PLACEHOLDER_ENDPOINT.format(slug=self.slug):
            self.endpoint_url = None
        return self


class AgentPublicResponse(BaseModel):
    """What any signed-in account may read about an agent it does not own.

    No owner identifier, address, authentication scheme or connection data:
    those belong to the owner and to operators.
    """

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    slug: str
    description: str
    status: str
    kind: str = "agent"
    supported_task_types: Optional[List[str]] = None
    average_score: float = 0.0
    success_rate: float = 0.0
    completed_tasks_count: int = 0
    capabilities: List["PublicCapability"] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class PublicCapability(BaseModel):
    """A capability name and version, without its owner-supplied metadata."""

    model_config = ConfigDict(from_attributes=True)

    capability_name: str
    version: str


AgentPublicResponse.model_rebuild()


class AgentListResponse(BaseModel):
    """Paginated list of agents."""

    agents: List[Union[AgentResponse, AgentPublicResponse]]
    total: int = Field(..., description="Total number of agents matching the query")


class AgentHeartbeat(BaseModel):
    """Payload an agent sends to report its health status."""

    status: str = Field(
        ...,
        pattern=r"^(active|paused|disabled)$",
        description="Current operational status",
    )
    current_load: Optional[float] = Field(
        None, ge=0.0, le=1.0, description="Fraction of capacity in use (0-1)"
    )
    metadata: Optional[Dict[str, Any]] = Field(
        None, description="Additional runtime metadata"
    )

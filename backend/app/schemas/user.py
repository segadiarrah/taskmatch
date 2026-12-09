"""User-related Pydantic schemas."""

import re
from datetime import datetime
from typing import Literal, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


SIGNUP_CONTEXT = {"intent", "language", "country"}
SHORT_SOURCE = re.compile(r"[a-z0-9]+(?:[-_][a-z0-9]+)*")


class RegistrationAttribution(BaseModel):
    """Only allow first-party campaign tags and voluntarily shared signup context."""

    intent: Literal["project", "work", "executor", "mission", "agent"] | None = None
    language: Literal["en", "fr", "es", "pt", "zh"] | None = None
    country: str | None = Field(default=None, pattern=r"^[A-Z]{2}$")
    src: str | None = None
    utm_source: str | None = None
    utm_medium: str | None = None
    utm_campaign: str | None = None
    utm_content: str | None = None
    utm_term: str | None = None
    referral: str | None = None

    @field_validator("src")
    @classmethod
    def short_source(cls, value: str | None) -> str | None:
        return value if value and len(value) <= 64 and SHORT_SOURCE.fullmatch(value) else None

    @field_validator("utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "referral")
    @classmethod
    def campaign_label(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        if not value or len(value) > 100 or not all(c.isalnum() or c in " ._-" for c in value):
            return None
        return value


class UserCreate(BaseModel):
    """Schema for creating a new user account."""

    email: EmailStr = Field(..., description="User email address")
    password: str = Field(
        ..., min_length=8, max_length=128, description="Plain-text password"
    )
    full_name: str = Field(
        ..., min_length=1, max_length=256, description="Full display name"
    )
    role: str = Field(
        ...,
        pattern=r"^(client|agent_developer)$",
        description="Public account role; administrators are provisioned separately",
    )
    organization_name: Optional[str] = Field(
        None, max_length=256, description="Optional company or organization"
    )

    attribution: RegistrationAttribution = Field(default_factory=RegistrationAttribution)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.lower()

    @field_validator("full_name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Full name cannot be blank")
        return value


class UserLogin(BaseModel):
    """Schema for authenticating an existing user."""

    email: EmailStr = Field(..., description="Registered email address")
    password: str = Field(..., description="Plain-text password")


class UserResponse(BaseModel):
    """Schema returned when reading user data."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: str
    full_name: str
    role: str
    organization_name: Optional[str] = None
    is_active: bool
    created_at: datetime


PUBLIC_INTENTS = {"project", "work", "executor", "mission", "agent"}


class SessionUserResponse(UserResponse):
    """The signed-in person's own profile, with what the application shell needs.

    Only ``GET /auth/me`` returns it: the signup intent and verification state are
    never part of the profile other people (administrators) list.
    """

    intent: Optional[str] = None
    email_verified: bool = False

    @classmethod
    def for_user(cls, user) -> "SessionUserResponse":
        intent = (user.registration_attribution or {}).get("intent")
        return cls.model_validate(user).model_copy(update={
            "intent": intent if intent in PUBLIC_INTENTS else None,
            "email_verified": user.email_verified_at is not None,
        })


class UserUpdate(BaseModel):
    """Schema for partially updating a user profile."""

    full_name: Optional[str] = Field(
        None, min_length=1, max_length=256, description="Updated display name"
    )
    organization_name: Optional[str] = Field(
        None, max_length=256, description="Updated organization"
    )

    @field_validator("full_name")
    @classmethod
    def validate_name(cls, value: Optional[str]) -> str:
        # A name is required on the account: it can be changed, never removed.
        value = (value or "").strip()
        if not value:
            raise ValueError("Full name cannot be blank")
        return value

    @field_validator("organization_name")
    @classmethod
    def optional_organization(cls, value: Optional[str]) -> Optional[str]:
        value = (value or "").strip()
        return value or None


class PasswordChange(BaseModel):
    """A signed-in password change. The current password is always required."""

    current_password: str = Field(..., min_length=1, max_length=128)
    new_password: str = Field(..., min_length=8, max_length=128)


class Token(BaseModel):
    """JWT token response after successful authentication."""

    access_token: str = Field(..., description="Encoded JWT access token")
    token_type: str = Field(default="bearer", description="Token type (always bearer)")

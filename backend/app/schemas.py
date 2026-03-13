from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, EmailStr, Field


# ── Auth ────────────────────────────────────────────────────────────────────

class SignupRequest(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    avatar_color: str = "#6366f1"


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserRead(BaseModel):
    id: int
    name: str
    email: str
    avatar_color: str
    created_at: datetime


# ── People ───────────────────────────────────────────────────────────────────

class MemberRead(BaseModel):
    id: int
    name: str
    avatar_color: str
    email: str = ""


# ── Groups ───────────────────────────────────────────────────────────────────

class GroupCreate(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    description: str = Field(default="", max_length=200)
    accent: Literal["sunset", "lagoon", "forest", "violet"] = "lagoon"


class GroupRead(BaseModel):
    id: int
    name: str
    description: str
    accent: str
    members: list[MemberRead]
    created_at: Optional[datetime] = None


class AddMemberRequest(BaseModel):
    person_id: int


# ── Expenses ─────────────────────────────────────────────────────────────────

SplitType = Literal["equal", "exact", "percentage", "shares"]


class ParticipantInput(BaseModel):
    person_id: int
    value: float = 0.0  # share / percentage / exact amount depending on split_type


class ExpenseCreate(BaseModel):
    title: str = Field(min_length=2, max_length=80)
    amount: float = Field(gt=0)
    group_id: int
    paid_by_id: int
    split_type: SplitType = "equal"
    split_between: list[int] = Field(min_length=1)          # for equal split
    participants: Optional[list[ParticipantInput]] = None   # for other splits
    notes: str = Field(default="", max_length=240)


class ExpenseUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=2, max_length=80)
    amount: Optional[float] = Field(default=None, gt=0)
    paid_by_id: Optional[int] = None
    split_type: Optional[SplitType] = None
    split_between: Optional[list[int]] = None
    participants: Optional[list[ParticipantInput]] = None
    notes: Optional[str] = Field(default=None, max_length=240)


class ExpenseParticipantRead(BaseModel):
    person_id: int
    share_cents: int


class ExpenseRead(BaseModel):
    id: int
    title: str
    amount_cents: int
    group_id: int
    paid_by_id: int
    split_type: str
    notes: str
    created_at: datetime
    split_between: list[ExpenseParticipantRead]


# ── Balances ─────────────────────────────────────────────────────────────────

class GroupBalanceRead(BaseModel):
    member_id: int
    name: str
    avatar_color: str
    balance_cents: int


class SettlementSuggestion(BaseModel):
    from_id: int
    from_name: str
    to_id: int
    to_name: str
    amount_cents: int


class GroupSummaryRead(BaseModel):
    id: int
    name: str
    description: str
    accent: str
    total_spend_cents: int
    balances: list[GroupBalanceRead]
    suggestions: list[SettlementSuggestion] = []


# ── Settlements ───────────────────────────────────────────────────────────────

class SettlementCreate(BaseModel):
    group_id: int
    payer_id: int
    payee_id: int
    amount: float = Field(gt=0)
    note: str = Field(default="", max_length=240)


class SettlementRead(BaseModel):
    id: int
    group_id: int
    payer_id: int
    payee_id: int
    amount_cents: int
    note: str
    settled_at: datetime


# ── Notifications ─────────────────────────────────────────────────────────────

class NotificationRead(BaseModel):
    id: int
    person_id: int
    kind: str
    message: str
    read: bool
    created_at: datetime


# ── Dashboard ─────────────────────────────────────────────────────────────────

class RecentExpenseRead(BaseModel):
    id: int
    title: str
    amount_cents: int
    group_id: int
    group_name: str
    paid_by_name: str
    participant_names: list[str]
    created_at: datetime


class DashboardResponse(BaseModel):
    total_spend_cents: int
    open_groups: int
    total_you_owe_cents: int
    total_owed_to_you_cents: int
    recent_expenses: list[RecentExpenseRead]
    groups: list[GroupSummaryRead]

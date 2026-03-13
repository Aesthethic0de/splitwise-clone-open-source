from datetime import datetime, timezone
from typing import Optional

from sqlmodel import Field, SQLModel


class User(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str
    email: str = Field(index=True, unique=True)
    hashed_password: str
    avatar_color: str = "#6366f1"
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class Person(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str
    email: str = Field(default="", index=True)
    avatar_color: str
    user_id: Optional[int] = Field(default=None, foreign_key="user.id")


class Group(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str
    description: str
    accent: str
    created_by_id: Optional[int] = Field(default=None, foreign_key="person.id")
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class GroupMemberLink(SQLModel, table=True):
    group_id: int = Field(foreign_key="group.id", primary_key=True)
    person_id: int = Field(foreign_key="person.id", primary_key=True)


class Expense(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    group_id: int = Field(foreign_key="group.id", index=True)
    title: str
    amount_cents: int
    paid_by_id: int = Field(foreign_key="person.id")
    split_type: str = "equal"  # equal | exact | percentage | shares
    notes: str = ""
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: Optional[datetime] = Field(default=None)


class ExpenseParticipant(SQLModel, table=True):
    expense_id: int = Field(foreign_key="expense.id", primary_key=True)
    person_id: int = Field(foreign_key="person.id", primary_key=True)
    share_cents: int


class Settlement(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    group_id: int = Field(foreign_key="group.id", index=True)
    payer_id: int = Field(foreign_key="person.id")   # person who pays
    payee_id: int = Field(foreign_key="person.id")   # person who receives
    amount_cents: int
    note: str = ""
    settled_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class Notification(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    person_id: int = Field(foreign_key="person.id", index=True)
    kind: str          # expense_added | settlement_completed | added_to_group
    message: str
    read: bool = False
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

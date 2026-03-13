from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, status
from fastapi.middleware.cors import CORSMiddleware
from sqlmodel import Session, select

from .auth import create_access_token, get_current_user, get_optional_user, verify_password
from .database import engine, get_session, init_db
from .models import Person, User
from .schemas import (
    AddMemberRequest,
    DashboardResponse,
    ExpenseCreate,
    ExpenseRead,
    ExpenseUpdate,
    GroupCreate,
    GroupRead,
    LoginRequest,
    MemberRead,
    NotificationRead,
    SettlementCreate,
    SettlementRead,
    GroupSummaryRead,
    SignupRequest,
    TokenResponse,
    UserRead,
)
from .seed import seed_database
from .services import (
    add_group_member,
    build_dashboard,
    create_expense,
    create_group,
    create_settlement,
    delete_expense,
    delete_group,
    get_group_balances,
    get_group_expenses,
    get_notifications,
    get_settlements,
    list_groups,
    list_people,
    login_user,
    mark_notifications_read,
    remove_group_member,
    signup_user,
    update_expense,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    with Session(engine) as session:
        seed_database(session)
    yield


app = FastAPI(
    title="Splitwise Clone API",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Health ────────────────────────────────────────────────────────────────────

@app.get("/health")
def health_check() -> dict[str, str]:
    return {"status": "ok"}


# ── Auth ──────────────────────────────────────────────────────────────────────

@app.post("/auth/signup", response_model=UserRead, status_code=201)
def post_signup(payload: SignupRequest, session: Session = Depends(get_session)) -> UserRead:
    return signup_user(session, payload)


@app.post("/auth/login", response_model=TokenResponse)
def post_login(payload: LoginRequest, session: Session = Depends(get_session)) -> TokenResponse:
    token = login_user(session, payload.email, payload.password)
    return TokenResponse(access_token=token)


@app.get("/auth/me", response_model=UserRead)
def get_me(current_user: User = Depends(get_current_user)) -> UserRead:
    return UserRead(
        id=current_user.id,
        name=current_user.name,
        email=current_user.email,
        avatar_color=current_user.avatar_color,
        created_at=current_user.created_at,
    )


# ── People ────────────────────────────────────────────────────────────────────

@app.get("/api/people", response_model=list[MemberRead])
def get_people(session: Session = Depends(get_session)) -> list[MemberRead]:
    return list_people(session)


# ── Groups ────────────────────────────────────────────────────────────────────

@app.get("/api/groups", response_model=list[GroupRead])
def get_groups(session: Session = Depends(get_session)) -> list[GroupRead]:
    return list_groups(session)


@app.post("/api/groups", response_model=GroupRead, status_code=201)
def post_group(
    payload: GroupCreate,
    session: Session = Depends(get_session),
    current_user: User | None = Depends(get_optional_user),
) -> GroupRead:
    creator_person_id: int | None = None
    if current_user is not None:
        person = session.exec(select(Person).where(Person.user_id == current_user.id)).first()
        if person:
            creator_person_id = person.id
    return create_group(session, payload, creator_person_id)


@app.post("/api/groups/{group_id}/members", response_model=GroupRead)
def post_group_member(
    group_id: int,
    payload: AddMemberRequest,
    session: Session = Depends(get_session),
) -> GroupRead:
    return add_group_member(session, group_id, payload)


@app.delete("/api/groups/{group_id}/members/{person_id}", response_model=GroupRead)
def del_group_member(
    group_id: int,
    person_id: int,
    session: Session = Depends(get_session),
) -> GroupRead:
    return remove_group_member(session, group_id, person_id)


@app.delete("/api/groups/{group_id}", status_code=204)
def del_group(group_id: int, session: Session = Depends(get_session)) -> None:
    delete_group(session, group_id)


# ── Expenses ──────────────────────────────────────────────────────────────────

@app.get("/api/groups/{group_id}/expenses", response_model=list[ExpenseRead])
def get_expenses(group_id: int, session: Session = Depends(get_session)) -> list[ExpenseRead]:
    return get_group_expenses(session, group_id)


@app.post("/api/expenses", response_model=ExpenseRead, status_code=201)
def post_expense(
    payload: ExpenseCreate,
    session: Session = Depends(get_session),
) -> ExpenseRead:
    return create_expense(session, payload)


@app.patch("/api/expenses/{expense_id}", response_model=ExpenseRead)
def patch_expense(
    expense_id: int,
    payload: ExpenseUpdate,
    session: Session = Depends(get_session),
) -> ExpenseRead:
    return update_expense(session, expense_id, payload)


@app.delete("/api/expenses/{expense_id}", status_code=204)
def del_expense(expense_id: int, session: Session = Depends(get_session)) -> None:
    delete_expense(session, expense_id)


# ── Balances ──────────────────────────────────────────────────────────────────

@app.get("/api/groups/{group_id}/balances", response_model=GroupSummaryRead)
def get_balances(group_id: int, session: Session = Depends(get_session)) -> GroupSummaryRead:
    return get_group_balances(session, group_id)


# ── Settlements ───────────────────────────────────────────────────────────────

@app.get("/api/groups/{group_id}/settlements", response_model=list[SettlementRead])
def get_group_settlements(group_id: int, session: Session = Depends(get_session)) -> list[SettlementRead]:
    return get_settlements(session, group_id)


@app.post("/api/settle", response_model=SettlementRead, status_code=201)
def post_settle(
    payload: SettlementCreate,
    session: Session = Depends(get_session),
) -> SettlementRead:
    return create_settlement(session, payload)


# ── Dashboard ─────────────────────────────────────────────────────────────────

@app.get("/api/dashboard", response_model=DashboardResponse)
def get_dashboard(
    session: Session = Depends(get_session),
    current_user: User | None = Depends(get_optional_user),
) -> DashboardResponse:
    viewer_person_id: int | None = None
    if current_user is not None:
        person = session.exec(select(Person).where(Person.user_id == current_user.id)).first()
        if person:
            viewer_person_id = person.id
    return build_dashboard(session, viewer_person_id)


# ── Notifications ─────────────────────────────────────────────────────────────

@app.get("/api/notifications/{person_id}", response_model=list[NotificationRead])
def get_notifications_for_person(person_id: int, session: Session = Depends(get_session)) -> list[NotificationRead]:
    notes = get_notifications(session, person_id)
    return [
        NotificationRead(
            id=n.id, person_id=n.person_id, kind=n.kind,
            message=n.message, read=n.read, created_at=n.created_at,
        )
        for n in notes
    ]


@app.post("/api/notifications/{person_id}/read", status_code=204)
def mark_read(person_id: int, session: Session = Depends(get_session)) -> None:
    mark_notifications_read(session, person_id)

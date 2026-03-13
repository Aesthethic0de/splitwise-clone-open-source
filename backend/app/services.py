from collections import defaultdict
from datetime import datetime, timezone

from fastapi import HTTPException
from sqlmodel import Session, select

from .models import (
    Expense,
    ExpenseParticipant,
    Group,
    GroupMemberLink,
    Notification,
    Person,
    Settlement,
    User,
)
from .schemas import (
    AddMemberRequest,
    DashboardResponse,
    ExpenseCreate,
    ExpenseParticipantRead,
    ExpenseRead,
    ExpenseUpdate,
    GroupBalanceRead,
    GroupCreate,
    GroupRead,
    GroupSummaryRead,
    MemberRead,
    RecentExpenseRead,
    SettlementCreate,
    SettlementRead,
    SettlementSuggestion,
    SignupRequest,
    UserRead,
)
from .auth import hash_password, verify_password, create_access_token


# ── Auth ─────────────────────────────────────────────────────────────────────

def signup_user(session: Session, payload: SignupRequest) -> UserRead:
    existing = session.exec(select(User).where(User.email == payload.email)).first()
    if existing is not None:
        raise HTTPException(status_code=409, detail="Email already registered")
    user = User(
        name=payload.name,
        email=payload.email,
        hashed_password=hash_password(payload.password),
        avatar_color=payload.avatar_color,
    )
    session.add(user)
    session.commit()
    session.refresh(user)
    # also create a matching Person entry
    person = Person(name=user.name, email=user.email, avatar_color=user.avatar_color, user_id=user.id)
    session.add(person)
    session.commit()
    return UserRead(id=user.id, name=user.name, email=user.email, avatar_color=user.avatar_color, created_at=user.created_at)


def login_user(session: Session, email: str, password: str) -> str:
    user = session.exec(select(User).where(User.email == email)).first()
    if user is None or not verify_password(password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    return create_access_token(user.id)


# ── People ────────────────────────────────────────────────────────────────────

def list_people(session: Session) -> list[MemberRead]:
    people = session.exec(select(Person).order_by(Person.name)).all()
    return [MemberRead(id=p.id, name=p.name, avatar_color=p.avatar_color, email=p.email) for p in people]


# ── Groups ────────────────────────────────────────────────────────────────────

def _build_group_reads(session: Session, groups: list[Group]) -> list[GroupRead]:
    memberships = session.exec(select(GroupMemberLink)).all()
    people = {p.id: p for p in session.exec(select(Person)).all()}

    member_map: dict[int, list[MemberRead]] = defaultdict(list)
    for m in memberships:
        person = people.get(m.person_id)
        if person:
            member_map[m.group_id].append(
                MemberRead(id=person.id, name=person.name, avatar_color=person.avatar_color, email=person.email)
            )

    return [
        GroupRead(
            id=g.id,
            name=g.name,
            description=g.description,
            accent=g.accent,
            members=sorted(member_map[g.id], key=lambda x: x.name),
            created_at=g.created_at,
        )
        for g in groups
    ]


def list_groups(session: Session) -> list[GroupRead]:
    groups = session.exec(select(Group).order_by(Group.name)).all()
    return _build_group_reads(session, list(groups))


def create_group(session: Session, payload: GroupCreate, creator_person_id: int | None = None) -> GroupRead:
    group = Group(
        name=payload.name,
        description=payload.description,
        accent=payload.accent,
        created_by_id=creator_person_id,
    )
    session.add(group)
    session.commit()
    session.refresh(group)
    # add creator as member
    if creator_person_id:
        session.add(GroupMemberLink(group_id=group.id, person_id=creator_person_id))
        session.commit()
        _notify(session, creator_person_id, "added_to_group", f"You created group '{group.name}'.")
    return _build_group_reads(session, [group])[0]


def add_group_member(session: Session, group_id: int, payload: AddMemberRequest) -> GroupRead:
    group = session.get(Group, group_id)
    if group is None:
        raise HTTPException(status_code=404, detail="Group not found")
    existing = session.get(GroupMemberLink, (group_id, payload.person_id))
    if existing is not None:
        raise HTTPException(status_code=409, detail="Person already in group")
    person = session.get(Person, payload.person_id)
    if person is None:
        raise HTTPException(status_code=404, detail="Person not found")
    session.add(GroupMemberLink(group_id=group_id, person_id=payload.person_id))
    session.commit()
    _notify(session, payload.person_id, "added_to_group", f"You were added to group '{group.name}'.")
    return _build_group_reads(session, [group])[0]


def remove_group_member(session: Session, group_id: int, person_id: int) -> GroupRead:
    group = session.get(Group, group_id)
    if group is None:
        raise HTTPException(status_code=404, detail="Group not found")
    link = session.get(GroupMemberLink, (group_id, person_id))
    if link is None:
        raise HTTPException(status_code=404, detail="Person not in group")
    session.delete(link)
    session.commit()
    return _build_group_reads(session, [group])[0]


def delete_group(session: Session, group_id: int) -> None:
    group = session.get(Group, group_id)
    if group is None:
        raise HTTPException(status_code=404, detail="Group not found")
    expenses = session.exec(select(Expense).where(Expense.group_id == group_id)).all()
    for expense in expenses:
        session.exec(  # type: ignore[call-arg]
            select(ExpenseParticipant).where(ExpenseParticipant.expense_id == expense.id)
        )
        participants = session.exec(
            select(ExpenseParticipant).where(ExpenseParticipant.expense_id == expense.id)
        ).all()
        for p in participants:
            session.delete(p)
        session.delete(expense)
    settlements = session.exec(select(Settlement).where(Settlement.group_id == group_id)).all()
    for s in settlements:
        session.delete(s)
    links = session.exec(select(GroupMemberLink).where(GroupMemberLink.group_id == group_id)).all()
    for link in links:
        session.delete(link)
    session.delete(group)
    session.commit()


# ── Expense helpers ───────────────────────────────────────────────────────────

def _compute_shares(
    amount_cents: int,
    split_type: str,
    split_between: list[int],
    participants: list | None,
) -> dict[int, int]:
    """Returns {person_id: share_cents}."""
    if split_type == "equal":
        ids = sorted(split_between)
        base, rem = divmod(amount_cents, len(ids))
        return {pid: base + (1 if i < rem else 0) for i, pid in enumerate(ids)}

    if participants is None or len(participants) == 0:
        raise HTTPException(status_code=400, detail="participants required for non-equal splits")

    if split_type == "exact":
        total = sum(int(round(p.value * 100)) for p in participants)
        if abs(total - amount_cents) > len(participants):
            raise HTTPException(status_code=400, detail="Exact amounts must sum to expense total")
        return {p.person_id: int(round(p.value * 100)) for p in participants}

    if split_type == "percentage":
        total_pct = sum(p.value for p in participants)
        if abs(total_pct - 100.0) > 0.01:
            raise HTTPException(status_code=400, detail="Percentages must sum to 100")
        shares: dict[int, int] = {}
        assigned = 0
        sorted_parts = sorted(participants, key=lambda x: x.person_id)
        for i, p in enumerate(sorted_parts):
            if i < len(sorted_parts) - 1:
                calc = int(amount_cents * p.value / 100)
                shares[p.person_id] = calc
                assigned += calc
            else:
                shares[p.person_id] = amount_cents - assigned
        return shares

    if split_type == "shares":
        total_shares = sum(p.value for p in participants)
        if total_shares <= 0:
            raise HTTPException(status_code=400, detail="Share values must be positive")
        shares = {}
        assigned = 0
        sorted_parts = sorted(participants, key=lambda x: x.person_id)
        for i, p in enumerate(sorted_parts):
            if i < len(sorted_parts) - 1:
                calc = int(amount_cents * p.value / total_shares)
                shares[p.person_id] = calc
                assigned += calc
            else:
                shares[p.person_id] = amount_cents - assigned
        return shares

    raise HTTPException(status_code=400, detail=f"Unknown split type: {split_type}")


def _expense_to_read(session: Session, expense: Expense) -> ExpenseRead:
    parts = session.exec(
        select(ExpenseParticipant).where(ExpenseParticipant.expense_id == expense.id)
    ).all()
    return ExpenseRead(
        id=expense.id,
        title=expense.title,
        amount_cents=expense.amount_cents,
        group_id=expense.group_id,
        paid_by_id=expense.paid_by_id,
        split_type=expense.split_type,
        notes=expense.notes,
        created_at=expense.created_at,
        split_between=[ExpenseParticipantRead(person_id=p.person_id, share_cents=p.share_cents) for p in parts],
    )


def create_expense(session: Session, payload: ExpenseCreate) -> ExpenseRead:
    group = session.get(Group, payload.group_id)
    if group is None:
        raise HTTPException(status_code=404, detail="Group not found")
    memberships = session.exec(
        select(GroupMemberLink).where(GroupMemberLink.group_id == payload.group_id)
    ).all()
    member_ids = {m.person_id for m in memberships}

    if payload.paid_by_id not in member_ids:
        raise HTTPException(status_code=400, detail="Payer must belong to the selected group")

    participant_ids = set(payload.split_between)
    if payload.participants:
        participant_ids |= {p.person_id for p in payload.participants}
    if not participant_ids.issubset(member_ids):
        raise HTTPException(status_code=400, detail="Split participants must belong to the selected group")

    amount_cents = int(round(payload.amount * 100))
    shares = _compute_shares(
        amount_cents,
        payload.split_type,
        payload.split_between,
        payload.participants,
    )

    expense = Expense(
        group_id=payload.group_id,
        title=payload.title.strip(),
        amount_cents=amount_cents,
        paid_by_id=payload.paid_by_id,
        split_type=payload.split_type,
        notes=payload.notes.strip(),
    )
    session.add(expense)
    session.commit()
    session.refresh(expense)

    for person_id, share_cents in shares.items():
        session.add(ExpenseParticipant(expense_id=expense.id, person_id=person_id, share_cents=share_cents))

    # notify all participants
    paid_by = session.get(Person, payload.paid_by_id)
    payer_name = paid_by.name if paid_by else "Someone"
    for pid in participant_ids:
        if pid != payload.paid_by_id:
            _notify(session, pid, "expense_added", f"{payer_name} added '{expense.title}' in '{group.name}'.")

    session.commit()
    return _expense_to_read(session, expense)


def update_expense(session: Session, expense_id: int, payload: ExpenseUpdate) -> ExpenseRead:
    expense = session.get(Expense, expense_id)
    if expense is None:
        raise HTTPException(status_code=404, detail="Expense not found")

    if payload.title is not None:
        expense.title = payload.title.strip()
    if payload.notes is not None:
        expense.notes = payload.notes.strip()
    if payload.paid_by_id is not None:
        expense.paid_by_id = payload.paid_by_id
    if payload.amount is not None or payload.split_type is not None or payload.split_between is not None or payload.participants is not None:
        new_amount_cents = int(round(payload.amount * 100)) if payload.amount is not None else expense.amount_cents
        new_split_type = payload.split_type or expense.split_type
        split_between = payload.split_between or []
        participants = payload.participants

        if new_split_type == "equal" and not split_between:
            existing_parts = session.exec(
                select(ExpenseParticipant).where(ExpenseParticipant.expense_id == expense_id)
            ).all()
            split_between = [p.person_id for p in existing_parts]

        shares = _compute_shares(new_amount_cents, new_split_type, split_between, participants)
        expense.amount_cents = new_amount_cents
        expense.split_type = new_split_type

        old_parts = session.exec(
            select(ExpenseParticipant).where(ExpenseParticipant.expense_id == expense_id)
        ).all()
        for p in old_parts:
            session.delete(p)
        for person_id, share_cents in shares.items():
            session.add(ExpenseParticipant(expense_id=expense.id, person_id=person_id, share_cents=share_cents))

    expense.updated_at = datetime.now(timezone.utc)
    session.add(expense)
    session.commit()
    return _expense_to_read(session, expense)


def delete_expense(session: Session, expense_id: int) -> None:
    expense = session.get(Expense, expense_id)
    if expense is None:
        raise HTTPException(status_code=404, detail="Expense not found")
    participants = session.exec(
        select(ExpenseParticipant).where(ExpenseParticipant.expense_id == expense_id)
    ).all()
    for p in participants:
        session.delete(p)
    session.delete(expense)
    session.commit()


def get_group_expenses(session: Session, group_id: int) -> list[ExpenseRead]:
    expenses = session.exec(
        select(Expense).where(Expense.group_id == group_id).order_by(Expense.created_at.desc())
    ).all()
    return [_expense_to_read(session, e) for e in expenses]


# ── Balance & Debt Simplification ─────────────────────────────────────────────

def _simplify_debts(balances: dict[int, int]) -> list[tuple[int, int, int]]:
    """
    Greedy debt simplification.
    Returns list of (from_id, to_id, amount_cents) transactions.
    """
    pos: list[list] = [[pid, bal] for pid, bal in balances.items() if bal > 0]
    neg: list[list] = [[pid, -bal] for pid, bal in balances.items() if bal < 0]
    pos.sort(key=lambda x: -x[1])
    neg.sort(key=lambda x: -x[1])

    transactions: list[tuple[int, int, int]] = []
    i = j = 0
    while i < len(pos) and j < len(neg):
        creditor_id, credit = pos[i]
        debtor_id, debt = neg[j]
        settle = min(credit, debt)
        transactions.append((debtor_id, creditor_id, settle))
        pos[i][1] -= settle
        neg[j][1] -= settle
        if pos[i][1] == 0:
            i += 1
        if neg[j][1] == 0:
            j += 1
    return transactions


def get_group_balances(session: Session, group_id: int) -> GroupSummaryRead:
    group = session.get(Group, group_id)
    if group is None:
        raise HTTPException(status_code=404, detail="Group not found")

    memberships = session.exec(select(GroupMemberLink).where(GroupMemberLink.group_id == group_id)).all()
    people = {p.id: p for p in session.exec(select(Person)).all()}
    expenses = session.exec(select(Expense).where(Expense.group_id == group_id)).all()
    participants = session.exec(
        select(ExpenseParticipant).where(
            ExpenseParticipant.expense_id.in_([e.id for e in expenses])  # type: ignore[attr-defined]
        )
    ).all()
    settlements = session.exec(select(Settlement).where(Settlement.group_id == group_id)).all()

    balances: dict[int, int] = {m.person_id: 0 for m in memberships}
    total = 0
    for expense in expenses:
        total += expense.amount_cents
        balances[expense.paid_by_id] = balances.get(expense.paid_by_id, 0) + expense.amount_cents
    for p in participants:
        if p.person_id in balances:
            balances[p.person_id] -= p.share_cents
    # apply settlements
    for s in settlements:
        balances[s.payee_id] = balances.get(s.payee_id, 0) - s.amount_cents
        balances[s.payer_id] = balances.get(s.payer_id, 0) + s.amount_cents

    transactions = _simplify_debts(balances)
    suggestions = [
        SettlementSuggestion(
            from_id=t[0],
            from_name=people[t[0]].name if t[0] in people else "?",
            to_id=t[1],
            to_name=people[t[1]].name if t[1] in people else "?",
            amount_cents=t[2],
        )
        for t in transactions
    ]

    return GroupSummaryRead(
        id=group.id,
        name=group.name,
        description=group.description,
        accent=group.accent,
        total_spend_cents=total,
        balances=sorted(
            [
                GroupBalanceRead(
                    member_id=pid,
                    name=people[pid].name if pid in people else "?",
                    avatar_color=people[pid].avatar_color if pid in people else "#999",
                    balance_cents=bal,
                )
                for pid, bal in balances.items()
            ],
            key=lambda x: x.balance_cents,
            reverse=True,
        ),
        suggestions=suggestions,
    )


# ── Settlements ───────────────────────────────────────────────────────────────

def create_settlement(session: Session, payload: SettlementCreate) -> SettlementRead:
    group = session.get(Group, payload.group_id)
    if group is None:
        raise HTTPException(status_code=404, detail="Group not found")
    amount_cents = int(round(payload.amount * 100))
    s = Settlement(
        group_id=payload.group_id,
        payer_id=payload.payer_id,
        payee_id=payload.payee_id,
        amount_cents=amount_cents,
        note=payload.note,
    )
    session.add(s)
    session.commit()
    session.refresh(s)
    payer = session.get(Person, payload.payer_id)
    payee = session.get(Person, payload.payee_id)
    if payee:
        _notify(session, payload.payee_id, "settlement_completed",
                f"{payer.name if payer else 'Someone'} settled ₹{payload.amount:.0f} with you in '{group.name}'.")
    session.commit()
    return SettlementRead(
        id=s.id, group_id=s.group_id, payer_id=s.payer_id, payee_id=s.payee_id,
        amount_cents=s.amount_cents, note=s.note, settled_at=s.settled_at,
    )


def get_settlements(session: Session, group_id: int) -> list[SettlementRead]:
    settlements = session.exec(
        select(Settlement).where(Settlement.group_id == group_id).order_by(Settlement.settled_at.desc())
    ).all()
    return [
        SettlementRead(
            id=s.id, group_id=s.group_id, payer_id=s.payer_id, payee_id=s.payee_id,
            amount_cents=s.amount_cents, note=s.note, settled_at=s.settled_at,
        )
        for s in settlements
    ]


# ── Notifications ─────────────────────────────────────────────────────────────

def _notify(session: Session, person_id: int, kind: str, message: str) -> None:
    session.add(Notification(person_id=person_id, kind=kind, message=message))


def get_notifications(session: Session, person_id: int) -> list:
    notes = session.exec(
        select(Notification)
        .where(Notification.person_id == person_id)
        .order_by(Notification.created_at.desc())
    ).all()
    return notes


def mark_notifications_read(session: Session, person_id: int) -> None:
    notes = session.exec(
        select(Notification)
        .where(Notification.person_id == person_id)
        .where(Notification.read == False)  # noqa: E712
    ).all()
    for n in notes:
        n.read = True
        session.add(n)
    session.commit()


# ── Dashboard ─────────────────────────────────────────────────────────────────

def build_dashboard(session: Session, viewer_person_id: int | None = None) -> DashboardResponse:
    groups = session.exec(select(Group).order_by(Group.name)).all()
    people = {p.id: p for p in session.exec(select(Person)).all()}
    memberships = session.exec(select(GroupMemberLink)).all()
    expenses = session.exec(select(Expense).order_by(Expense.created_at.desc())).all()
    participants = session.exec(select(ExpenseParticipant)).all()
    settlements = session.exec(select(Settlement)).all()

    parts_by_expense: dict[int, list[ExpenseParticipant]] = defaultdict(list)
    for p in participants:
        parts_by_expense[p.expense_id].append(p)

    members_by_group: dict[int, list[int]] = defaultdict(list)
    for m in memberships:
        members_by_group[m.group_id].append(m.person_id)

    settlements_by_group: dict[int, list[Settlement]] = defaultdict(list)
    for s in settlements:
        settlements_by_group[s.group_id].append(s)

    expenses_by_group: dict[int, list[Expense]] = defaultdict(list)
    for e in expenses:
        expenses_by_group[e.group_id].append(e)

    total_spend = 0
    group_summaries: list[GroupSummaryRead] = []

    for group in groups:
        balances: dict[int, int] = {pid: 0 for pid in members_by_group[group.id]}
        group_total = 0

        for expense in expenses_by_group[group.id]:
            group_total += expense.amount_cents
            balances[expense.paid_by_id] = balances.get(expense.paid_by_id, 0) + expense.amount_cents
            for p in parts_by_expense[expense.id]:
                if p.person_id in balances:
                    balances[p.person_id] -= p.share_cents

        for s in settlements_by_group[group.id]:
            balances[s.payee_id] = balances.get(s.payee_id, 0) - s.amount_cents
            balances[s.payer_id] = balances.get(s.payer_id, 0) + s.amount_cents

        total_spend += group_total
        transactions = _simplify_debts(balances)
        suggestions = [
            SettlementSuggestion(
                from_id=t[0],
                from_name=people[t[0]].name if t[0] in people else "?",
                to_id=t[1],
                to_name=people[t[1]].name if t[1] in people else "?",
                amount_cents=t[2],
            )
            for t in transactions
        ]
        group_summaries.append(
            GroupSummaryRead(
                id=group.id,
                name=group.name,
                description=group.description,
                accent=group.accent,
                total_spend_cents=group_total,
                balances=sorted(
                    [
                        GroupBalanceRead(
                            member_id=pid,
                            name=people[pid].name if pid in people else "?",
                            avatar_color=people[pid].avatar_color if pid in people else "#999",
                            balance_cents=bal,
                        )
                        for pid, bal in balances.items()
                        if pid in people
                    ],
                    key=lambda x: x.balance_cents,
                    reverse=True,
                ),
                suggestions=suggestions,
            )
        )

    # viewer-specific totals
    total_you_owe = 0
    total_owed_to_you = 0
    if viewer_person_id is not None:
        for gs in group_summaries:
            for b in gs.balances:
                if b.member_id == viewer_person_id:
                    if b.balance_cents < 0:
                        total_you_owe += abs(b.balance_cents)
                    else:
                        total_owed_to_you += b.balance_cents

    recent: list[RecentExpenseRead] = [
        RecentExpenseRead(
            id=e.id,
            title=e.title,
            amount_cents=e.amount_cents,
            group_id=e.group_id,
            group_name=next((g.name for g in groups if g.id == e.group_id), ""),
            paid_by_name=people[e.paid_by_id].name if e.paid_by_id in people else "?",
            participant_names=[
                people[p.person_id].name
                for p in parts_by_expense[e.id]
                if p.person_id in people
            ],
            created_at=e.created_at,
        )
        for e in expenses[:10]
    ]

    return DashboardResponse(
        total_spend_cents=total_spend,
        open_groups=len(groups),
        total_you_owe_cents=total_you_owe,
        total_owed_to_you_cents=total_owed_to_you,
        recent_expenses=recent,
        groups=group_summaries,
    )


from sqlmodel import Session, select

from .models import Group, GroupMemberLink, Person, User
from .schemas import ExpenseCreate
from .services import create_expense


def seed_database(session: Session) -> None:
    existing_group = session.exec(select(Group)).first()
    if existing_group is not None:
        return

    people = [
        Person(name="Ariana", email="ariana@example.com", avatar_color="#ff7052"),
        Person(name="Marcus", email="marcus@example.com", avatar_color="#1f7a8c"),
        Person(name="Neha", email="neha@example.com", avatar_color="#f5b700"),
        Person(name="Leo", email="leo@example.com", avatar_color="#4f772d"),
    ]
    for person in people:
        session.add(person)
    session.commit()

    for person in people:
        session.refresh(person)

    groups = [
        Group(
            name="Goa Escape",
            description="Flights, villas, and impulsive beach snacks.",
            accent="sunset",
        ),
        Group(
            name="Household",
            description="Groceries, utilities, and the overly ambitious cleaning rota.",
            accent="lagoon",
        ),
        Group(
            name="Friends",
            description="Weekend hangouts and shared adventures.",
            accent="violet",
        ),
    ]
    for group in groups:
        session.add(group)
    session.commit()

    for group in groups:
        session.refresh(group)

    trip_members = [people[0], people[1], people[2]]
    home_members = [people[1], people[2], people[3]]
    friends_members = [people[0], people[2], people[3]]

    for member in trip_members:
        session.add(GroupMemberLink(group_id=groups[0].id, person_id=member.id))
    for member in home_members:
        session.add(GroupMemberLink(group_id=groups[1].id, person_id=member.id))
    for member in friends_members:
        session.add(GroupMemberLink(group_id=groups[2].id, person_id=member.id))
    session.commit()

    create_expense(
        session,
        ExpenseCreate(
            title="Villa deposit",
            amount=240.0,
            group_id=groups[0].id,
            paid_by_id=people[0].id,
            split_between=[people[0].id, people[1].id, people[2].id],
            notes="Booked the sea-facing rooms.",
        ),
    )
    create_expense(
        session,
        ExpenseCreate(
            title="Groceries run",
            amount=64.5,
            group_id=groups[1].id,
            paid_by_id=people[2].id,
            split_between=[people[1].id, people[2].id, people[3].id],
            notes="Weekly staples and coffee beans.",
        ),
    )
    create_expense(
        session,
        ExpenseCreate(
            title="Flight tickets",
            amount=18000.0,
            group_id=groups[0].id,
            paid_by_id=people[1].id,
            split_between=[people[0].id, people[1].id, people[2].id],
            notes="Return flights, booked early.",
        ),
    )
    create_expense(
        session,
        ExpenseCreate(
            title="Restaurant dinner",
            amount=3500.0,
            group_id=groups[2].id,
            paid_by_id=people[0].id,
            split_between=[people[0].id, people[2].id, people[3].id],
            notes="Celebrated Leo's promotion.",
        ),
    )
    create_expense(
        session,
        ExpenseCreate(
            title="Electricity bill",
            amount=1250.0,
            group_id=groups[1].id,
            paid_by_id=people[3].id,
            split_between=[people[1].id, people[2].id, people[3].id],
            notes="March bill.",
        ),
    )

from datetime import datetime, timedelta, timezone
from decimal import Decimal

from sqlalchemy import delete, select

from app.database import SessionLocal
from app.models.category import Category
from app.models.transaction import Transaction
from app.models.user import User


def month_start(months_ago: int) -> datetime:
    today = datetime.now(timezone.utc)
    year = today.year
    month = today.month - months_ago
    while month <= 0:
        year -= 1
        month += 12
    return datetime(year, month, 1, tzinfo=timezone.utc)


async def main() -> None:
    async with SessionLocal() as session:
        user_email = "alex.nguyen@example.com"
        user = await session.scalar(select(User).where(User.email == user_email))
        if user is None:
            user = User(email=user_email, full_name="Mads")
            session.add(user)
            await session.flush()

        category_names = [
            "Salary",
            "Freelance",
            "Rent",
            "Groceries",
            "Transport",
            "Utilities",
            "Dining",
            "Health & Fitness",
            "Entertainment",
            "Savings",
        ]

        categories_by_name: dict[str, Category] = {}
        for name in category_names:
            existing = await session.scalar(select(Category).where(Category.name == name))
            if existing is None:
                existing = Category(name=name)
                session.add(existing)
                await session.flush()
            categories_by_name[name] = existing

        await session.execute(delete(Transaction).where(Transaction.user_id == user.id))

        seed_rows = []
        for i in range(6):
            base = month_start(i)
            seed_rows.extend(
                [
                    ("Salary", Decimal("5200.00"), "Monthly salary", base + timedelta(days=1)),
                    ("Freelance", Decimal("650.00"), "Design side project", base + timedelta(days=12)),
                    ("Rent", Decimal("-2350.00"), "Inner north apartment rent", base + timedelta(days=2)),
                    ("Groceries", Decimal("-640.00"), "Coles, Queen Vic Market", base + timedelta(days=8)),
                    ("Transport", Decimal("-210.00"), "Myki + occasional Uber", base + timedelta(days=10)),
                    ("Utilities", Decimal("-260.00"), "Electricity, internet, water", base + timedelta(days=14)),
                    ("Dining", Decimal("-420.00"), "Cafes, brunches, takeaway", base + timedelta(days=18)),
                    ("Health & Fitness", Decimal("-165.00"), "Gym + physio", base + timedelta(days=20)),
                    ("Entertainment", Decimal("-190.00"), "Streaming, concerts, events", base + timedelta(days=22)),
                    ("Savings", Decimal("-900.00"), "Transfer to high-interest saver", base + timedelta(days=24)),
                ]
            )

        for category_name, amount, description, posted_at in seed_rows:
            session.add(
                Transaction(
                    user_id=user.id,
                    category_id=categories_by_name[category_name].id,
                    amount=amount,
                    currency="AUD",
                    description=description,
                    posted_at=posted_at,
                )
            )

        await session.commit()
        print(f"Seed complete for user_id={user.id} with {len(seed_rows)} transactions.")


if __name__ == "__main__":
    import asyncio

    asyncio.run(main())

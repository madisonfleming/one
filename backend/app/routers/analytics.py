from __future__ import annotations

from decimal import Decimal
from typing import Any, Optional

import pandas as pd
from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_session
from app.models.category import Category
from app.models.transaction import Transaction

router = APIRouter(prefix="/analytics", tags=["analytics"])


def _merchant_from_description(description: str) -> str:
    if " - " in description:
        return description.split(" - ", 1)[0].strip().title()
    if "," in description:
        return description.split(",", 1)[0].strip().title()
    words = description.strip().split()
    return " ".join(words[:3]).title() if words else "Unknown"


@router.get("/monthly-summary")
async def monthly_summary(
    session: AsyncSession = Depends(get_session),
    user_id: Optional[int] = Query(default=None, ge=1),
    months: int = Query(default=6, ge=1, le=24),
) -> dict[str, Any]:
    month_col = func.date_trunc("month", Transaction.posted_at).label("month")
    income_col = func.sum(func.abs(Transaction.amount)).filter(Transaction.amount > 0).label("income")
    expense_col = func.sum(func.abs(Transaction.amount)).filter(Transaction.amount < 0).label("expense")
    net_col = func.sum(Transaction.amount).label("net")

    stmt = (
        select(month_col, income_col, expense_col, net_col)
        .group_by(month_col)
        .order_by(month_col.desc())
        .limit(months)
    )
    if user_id is not None:
        stmt = stmt.where(Transaction.user_id == user_id)
    rows = list((await session.execute(stmt)).all())
    rows.reverse()

    monthly: list[dict[str, str]] = []
    latest_income = Decimal("0")
    latest_expense = Decimal("0")
    latest_net = Decimal("0")
    for month, income, expense, net in rows:
        i = Decimal(income or 0)
        e = Decimal(expense or 0)
        n = Decimal(net or 0)
        savings_rate = (n / i * Decimal("100")) if i > 0 else Decimal("0")
        monthly.append(
            {
                "month": month.date().isoformat(),
                "income": str(i),
                "expense": str(e),
                "net": str(n),
                "savings_rate": str(round(savings_rate, 2)),
            }
        )
        latest_income, latest_expense, latest_net = i, e, n

    tx_stmt = select(Transaction.description, Transaction.amount)
    if user_id is not None:
        tx_stmt = tx_stmt.where(Transaction.user_id == user_id)
    tx_rows = list((await session.execute(tx_stmt)).all())
    merchants: dict[str, Decimal] = {}
    for description, amount in tx_rows:
        if amount is None or Decimal(amount) >= 0:
            continue
        merchant = _merchant_from_description(description)
        merchants[merchant] = merchants.get(merchant, Decimal("0")) + abs(Decimal(amount))
    top_merchants = [
        {"merchant": name, "total_spend": str(total)}
        for name, total in sorted(merchants.items(), key=lambda x: x[1], reverse=True)[:8]
    ]

    return {
        "latest_month": {
            "income": str(latest_income),
            "expense": str(latest_expense),
            "net": str(latest_net),
            "savings_rate": str(round((latest_net / latest_income * Decimal("100")) if latest_income > 0 else Decimal("0"), 2)),
        },
        "monthly": monthly,
        "top_merchants": top_merchants,
    }


@router.get("/spending-trends")
async def spending_trends(
    session: AsyncSession = Depends(get_session),
    user_id: Optional[int] = Query(default=None, ge=1),
    months: int = Query(default=12, ge=3, le=36),
) -> list[dict[str, str]]:
    month_col = func.date_trunc("month", Transaction.posted_at).label("month")
    income_col = func.sum(func.abs(Transaction.amount)).filter(Transaction.amount > 0).label("income")
    expense_col = func.sum(func.abs(Transaction.amount)).filter(Transaction.amount < 0).label("expense")
    net_col = func.sum(Transaction.amount).label("net")
    stmt = (
        select(month_col, income_col, expense_col, net_col)
        .group_by(month_col)
        .order_by(month_col.asc())
    )
    if user_id is not None:
        stmt = stmt.where(Transaction.user_id == user_id)
    rows = list((await session.execute(stmt)).all())[-months:]

    df = pd.DataFrame(
        [
            {
                "month": row[0].date().isoformat(),
                "income": float(row[1] or 0),
                "expense": float(row[2] or 0),
                "net": float(row[3] or 0),
            }
            for row in rows
        ]
    )
    if df.empty:
        return []
    df["rolling_expense_3m"] = df["expense"].rolling(window=3, min_periods=1).mean()
    df["rolling_income_3m"] = df["income"].rolling(window=3, min_periods=1).mean()
    df["savings_rate"] = df.apply(
        lambda r: ((r["net"] / r["income"]) * 100) if r["income"] > 0 else 0, axis=1
    )

    return [
        {
            "month": str(row["month"]),
            "income": f"{row['income']:.2f}",
            "expense": f"{row['expense']:.2f}",
            "net": f"{row['net']:.2f}",
            "rolling_expense_3m": f"{row['rolling_expense_3m']:.2f}",
            "rolling_income_3m": f"{row['rolling_income_3m']:.2f}",
            "savings_rate": f"{row['savings_rate']:.2f}",
        }
        for _, row in df.iterrows()
    ]


@router.get("/category-breakdown")
async def category_breakdown(
    session: AsyncSession = Depends(get_session),
    user_id: Optional[int] = Query(default=None, ge=1),
) -> list[dict[str, str]]:
    stmt = (
        select(Category.name, func.sum(func.abs(Transaction.amount)).label("total"))
        .join(Category, Category.id == Transaction.category_id, isouter=True)
        .where(Transaction.amount < 0)
        .group_by(Category.name)
        .order_by(func.sum(func.abs(Transaction.amount)).desc())
    )
    if user_id is not None:
        stmt = stmt.where(Transaction.user_id == user_id)
    rows = list((await session.execute(stmt)).all())
    grand_total = sum(Decimal(total or 0) for _, total in rows) or Decimal("1")

    return [
        {
            "category": category_name or "Uncategorised",
            "total_spend": str(Decimal(total or 0)),
            "share_percent": str(round((Decimal(total or 0) / grand_total) * Decimal("100"), 2)),
        }
        for category_name, total in rows
    ]


@router.get("/anomalies")
async def anomalies(
    session: AsyncSession = Depends(get_session),
    user_id: Optional[int] = Query(default=None, ge=1),
) -> dict[str, Any]:
    stmt = select(Transaction.id, Transaction.description, Transaction.amount, Transaction.posted_at)
    if user_id is not None:
        stmt = stmt.where(Transaction.user_id == user_id)
    rows = list((await session.execute(stmt)).all())
    if not rows:
        return {"outliers": [], "recurring_expenses": []}

    df = pd.DataFrame(
        [
            {
                "id": tx_id,
                "description": description,
                "amount": float(amount),
                "posted_at": posted_at,
                "merchant": _merchant_from_description(description),
            }
            for tx_id, description, amount, posted_at in rows
        ]
    )
    expense_df = df[df["amount"] < 0].copy()
    expense_df["abs_amount"] = expense_df["amount"].abs()

    outliers: list[dict[str, Any]] = []
    if not expense_df.empty:
        mean = expense_df["abs_amount"].mean()
        std = expense_df["abs_amount"].std()
        if std and std > 0:
            expense_df["z"] = (expense_df["abs_amount"] - mean) / std
            flagged = expense_df[expense_df["z"] >= 2.0].sort_values("abs_amount", ascending=False)
            outliers = [
                {
                    "transaction_id": int(row["id"]),
                    "merchant": row["merchant"],
                    "description": row["description"],
                    "amount": f"{row['amount']:.2f}",
                    "posted_at": row["posted_at"].isoformat(),
                    "z_score": f"{row['z']:.2f}",
                }
                for _, row in flagged.head(10).iterrows()
            ]

    recurring_expenses: list[dict[str, Any]] = []
    if not expense_df.empty:
        expense_df["month"] = pd.to_datetime(expense_df["posted_at"]).dt.to_period("M")
        grouped = (
            expense_df.groupby(["merchant", "abs_amount"])["month"]
            .nunique()
            .reset_index(name="month_count")
        )
        recurring = grouped[grouped["month_count"] >= 3].sort_values(
            ["month_count", "abs_amount"], ascending=[False, False]
        )
        recurring_expenses = [
            {
                "merchant": row["merchant"],
                "typical_amount": f"{-row['abs_amount']:.2f}",
                "months_observed": int(row["month_count"]),
            }
            for _, row in recurring.head(12).iterrows()
        ]

    return {"outliers": outliers, "recurring_expenses": recurring_expenses}

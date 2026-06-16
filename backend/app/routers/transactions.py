from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation
from io import StringIO
from typing import Optional

import pandas as pd
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy import case, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_session
from app.models.category import Category
from app.models.transaction import Transaction
from app.models.user import User
from app.schemas.transaction import TransactionCreate, TransactionRead, TransactionUpdate

router = APIRouter(prefix="/transactions", tags=["transactions"])


CATEGORY_KEYWORDS = {
    "Rent": ["rent", "real estate"],
    "Groceries": ["coles", "woolworths", "aldi", "market"],
    "Transport": ["myki", "uber", "ptv", "shell", "bp"],
    "Utilities": ["origin", "agl", "telstra", "optus", "water"],
    "Dining": ["cafe", "coffee", "restaurant", "uber eats", "doordash"],
    "Health & Fitness": ["chemist", "pharmacy", "gym", "health"],
    "Entertainment": ["netflix", "spotify", "cinema", "ticket"],
    "Salary": ["salary", "payroll", "wages"],
    "Freelance": ["invoice", "freelance", "client payment"],
}


def _match_column(columns: list[str], candidates: list[str]) -> Optional[str]:
    lower_map = {c.lower().strip(): c for c in columns}
    for candidate in candidates:
        if candidate in lower_map:
            return lower_map[candidate]
    return None


def _parse_amount(raw_value: object) -> Decimal:
    text = str(raw_value).strip()
    if not text:
        raise ValueError("Missing amount")
    neg = "(" in text and ")" in text
    cleaned = text.replace("$", "").replace(",", "").replace("(", "").replace(")", "").strip()
    lowered = cleaned.lower()
    if lowered.endswith("dr"):
        neg = True
        cleaned = cleaned[:-2].strip()
    if lowered.endswith("cr"):
        cleaned = cleaned[:-2].strip()
    try:
        amount = Decimal(cleaned)
    except InvalidOperation as exc:
        raise ValueError(f"Invalid amount: {raw_value}") from exc
    if neg and amount > 0:
        amount = -amount
    return amount


def _derive_category(description: str) -> str:
    lowered = description.lower()
    for category_name, keywords in CATEGORY_KEYWORDS.items():
        if any(keyword in lowered for keyword in keywords):
            return category_name
    return "Uncategorised"


@router.get("", response_model=list[TransactionRead])
async def list_transactions(
    session: AsyncSession = Depends(get_session),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    user_id: Optional[int] = Query(default=None, ge=1),
    category_id: Optional[int] = Query(default=None, ge=1),
    kind: Optional[str] = Query(default=None, pattern="^(income|expense)$"),
    start_date: Optional[datetime] = Query(default=None),
    end_date: Optional[datetime] = Query(default=None),
) -> list[Transaction]:
    stmt = select(Transaction)

    if user_id is not None:
        stmt = stmt.where(Transaction.user_id == user_id)
    if category_id is not None:
        stmt = stmt.where(Transaction.category_id == category_id)
    if start_date is not None:
        stmt = stmt.where(Transaction.posted_at >= start_date)
    if end_date is not None:
        stmt = stmt.where(Transaction.posted_at <= end_date)
    if kind == "income":
        stmt = stmt.where(Transaction.amount > 0)
    if kind == "expense":
        stmt = stmt.where(Transaction.amount < 0)

    result = await session.execute(stmt.order_by(Transaction.posted_at.desc()).offset(skip).limit(limit))
    return list(result.scalars().all())


@router.get("/count")
async def count_transactions(session: AsyncSession = Depends(get_session)) -> dict[str, int]:
    total = await session.scalar(select(func.count()).select_from(Transaction))
    return {"total": int(total or 0)}


@router.get("/monthly-totals")
async def monthly_totals(
    session: AsyncSession = Depends(get_session),
    user_id: Optional[int] = Query(default=None, ge=1),
    months: int = Query(default=6, ge=1, le=24),
) -> list[dict[str, str]]:
    month_col = func.date_trunc("month", Transaction.posted_at).label("month")
    income_col = func.sum(case((Transaction.amount > 0, Transaction.amount), else_=0)).label(
        "income"
    )
    expense_col = func.sum(case((Transaction.amount < 0, Transaction.amount), else_=0)).label(
        "expense"
    )
    net_col = func.sum(Transaction.amount).label("net")

    stmt = (
        select(month_col, income_col, expense_col, net_col)
        .group_by(month_col)
        .order_by(month_col.desc())
        .limit(months)
    )
    if user_id is not None:
        stmt = stmt.where(Transaction.user_id == user_id)

    result = await session.execute(stmt)
    rows = list(result.all())
    rows.reverse()

    response: list[dict[str, str]] = []
    for month, income, expense, net in rows:
        response.append(
            {
                "month": month.date().isoformat(),
                "income": str(income or 0),
                "expense": str(expense or 0),
                "net": str(net or 0),
            }
        )
    return response


@router.post("", response_model=TransactionRead, status_code=status.HTTP_201_CREATED)
async def create_transaction(
    payload: TransactionCreate,
    session: AsyncSession = Depends(get_session),
) -> Transaction:
    if payload.user_id is not None:
        user = await session.get(User, payload.user_id)
        if user is None:
            raise HTTPException(status_code=400, detail="user_id does not exist")

    if payload.category_id is not None:
        category = await session.get(Category, payload.category_id)
        if category is None:
            raise HTTPException(status_code=400, detail="category_id does not exist")

    posted_at = payload.posted_at or datetime.now(timezone.utc)
    row = Transaction(
        user_id=payload.user_id,
        category_id=payload.category_id,
        amount=payload.amount,
        currency=payload.currency,
        description=payload.description,
        posted_at=posted_at,
    )
    session.add(row)
    await session.commit()
    await session.refresh(row)
    return row


@router.post("/import-csv", status_code=status.HTTP_201_CREATED)
async def import_transactions_csv(
    session: AsyncSession = Depends(get_session),
    file: UploadFile = File(...),
    user_id: int = Form(...),
    default_currency: str = Form(default="AUD"),
) -> dict[str, int]:
    user = await session.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=400, detail="user_id does not exist")
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Please upload a CSV file")

    raw = await file.read()
    decoded = raw.decode("utf-8-sig", errors="ignore")
    if not decoded.strip():
        raise HTTPException(status_code=400, detail="Uploaded CSV is empty")

    df = pd.read_csv(StringIO(decoded))
    if df.empty:
        return {"imported": 0, "skipped": 0}

    columns = list(df.columns)
    date_col = _match_column(columns, ["date", "transaction date", "posted date"])
    desc_col = _match_column(columns, ["description", "narrative", "merchant", "details"])
    amount_col = _match_column(columns, ["amount", "transaction amount", "value"])
    debit_col = _match_column(columns, ["debit", "withdrawal"])
    credit_col = _match_column(columns, ["credit", "deposit"])

    if date_col is None or desc_col is None or (amount_col is None and (debit_col is None and credit_col is None)):
        raise HTTPException(
            status_code=400,
            detail="CSV needs date + description + amount (or debit/credit) columns",
        )

    category_cache: dict[str, Category] = {}
    for existing in (await session.execute(select(Category))).scalars().all():
        category_cache[existing.name.lower()] = existing

    imported = 0
    skipped = 0
    seen_keys: set[str] = set()

    for _, row in df.iterrows():
        try:
            posted = pd.to_datetime(row[date_col], errors="coerce")
            if pd.isna(posted):
                skipped += 1
                continue
            description = str(row[desc_col]).strip()
            if not description:
                skipped += 1
                continue

            if amount_col is not None:
                amount = _parse_amount(row[amount_col])
            else:
                debit = _parse_amount(row[debit_col]) if debit_col and pd.notna(row[debit_col]) else Decimal("0")
                credit = _parse_amount(row[credit_col]) if credit_col and pd.notna(row[credit_col]) else Decimal("0")
                amount = credit if credit != 0 else -abs(debit)

            if amount == 0:
                skipped += 1
                continue

            dedupe_key = f"{posted.date().isoformat()}|{description.lower()}|{amount}"
            if dedupe_key in seen_keys:
                skipped += 1
                continue
            seen_keys.add(dedupe_key)

            category_name = _derive_category(description)
            category = category_cache.get(category_name.lower())
            if category is None:
                category = Category(name=category_name)
                session.add(category)
                await session.flush()
                category_cache[category.name.lower()] = category

            txn = Transaction(
                user_id=user_id,
                category_id=category.id,
                amount=amount,
                currency=default_currency.upper(),
                description=description,
                posted_at=posted.to_pydatetime().replace(tzinfo=timezone.utc),
            )
            session.add(txn)
            imported += 1
        except Exception:
            skipped += 1

    await session.commit()
    return {"imported": imported, "skipped": skipped}


@router.get("/{transaction_id}", response_model=TransactionRead)
async def get_transaction(
    transaction_id: int,
    session: AsyncSession = Depends(get_session),
) -> Transaction:
    row = await session.get(Transaction, transaction_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Transaction not found")
    return row


@router.put("/{transaction_id}", response_model=TransactionRead)
async def update_transaction(
    transaction_id: int,
    payload: TransactionUpdate,
    session: AsyncSession = Depends(get_session),
) -> Transaction:
    row = await session.get(Transaction, transaction_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Transaction not found")

    updates = payload.model_dump(exclude_unset=True)

    if "user_id" in updates and updates["user_id"] is not None:
        user = await session.get(User, updates["user_id"])
        if user is None:
            raise HTTPException(status_code=400, detail="user_id does not exist")

    if "category_id" in updates and updates["category_id"] is not None:
        category = await session.get(Category, updates["category_id"])
        if category is None:
            raise HTTPException(status_code=400, detail="category_id does not exist")

    for key, value in updates.items():
        setattr(row, key, value)

    await session.commit()
    await session.refresh(row)
    return row


@router.delete("/{transaction_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_transaction(
    transaction_id: int,
    session: AsyncSession = Depends(get_session),
) -> None:
    row = await session.get(Transaction, transaction_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Transaction not found")
    await session.delete(row)
    await session.commit()

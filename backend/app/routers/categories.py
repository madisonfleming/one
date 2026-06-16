from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_session
from app.models.category import Category
from app.models.transaction import Transaction
from app.schemas.category import CategoryCreate, CategoryRead, CategoryUpdate

router = APIRouter(prefix="/categories", tags=["categories"])


@router.get("", response_model=list[CategoryRead])
async def list_categories(
    session: AsyncSession = Depends(get_session),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
) -> list[Category]:
    result = await session.execute(
        select(Category).order_by(Category.name.asc()).offset(skip).limit(limit)
    )
    return list(result.scalars().all())


@router.post("", response_model=CategoryRead, status_code=status.HTTP_201_CREATED)
async def create_category(
    payload: CategoryCreate,
    session: AsyncSession = Depends(get_session),
) -> Category:
    normalized_name = payload.name.strip()
    if not normalized_name:
        raise HTTPException(status_code=400, detail="Category name cannot be empty")
    existing = await session.scalar(select(Category).where(Category.name == normalized_name))
    if existing is not None:
        raise HTTPException(status_code=409, detail="Category already exists")

    row = Category(name=normalized_name)
    session.add(row)
    await session.commit()
    await session.refresh(row)
    return row


@router.get("/{category_id}", response_model=CategoryRead)
async def get_category(category_id: int, session: AsyncSession = Depends(get_session)) -> Category:
    row = await session.get(Category, category_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Category not found")
    return row


@router.put("/{category_id}", response_model=CategoryRead)
async def update_category(
    category_id: int,
    payload: CategoryUpdate,
    session: AsyncSession = Depends(get_session),
) -> Category:
    row = await session.get(Category, category_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Category not found")

    updates = payload.model_dump(exclude_unset=True)
    if "name" in updates:
        normalized_name = updates["name"].strip()
        if not normalized_name:
            raise HTTPException(status_code=400, detail="Category name cannot be empty")
        existing = await session.scalar(
            select(Category).where(Category.name == normalized_name, Category.id != category_id)
        )
        if existing is not None:
            raise HTTPException(status_code=409, detail="Category already exists")
        row.name = normalized_name

    await session.commit()
    await session.refresh(row)
    return row


@router.delete("/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_category(category_id: int, session: AsyncSession = Depends(get_session)) -> None:
    row = await session.get(Category, category_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Category not found")

    linked_count = await session.scalar(
        select(func.count()).select_from(Transaction).where(Transaction.category_id == category_id)
    )
    if int(linked_count or 0) > 0:
        raise HTTPException(
            status_code=409,
            detail="Cannot delete category with existing transactions",
        )

    await session.delete(row)
    await session.commit()

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_session
from app.models.transaction import Transaction
from app.models.user import User
from app.schemas.user import UserCreate, UserRead, UserUpdate

router = APIRouter(prefix="/users", tags=["users"])


@router.get("", response_model=list[UserRead])
async def list_users(
    session: AsyncSession = Depends(get_session),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
) -> list[User]:
    result = await session.execute(select(User).order_by(User.id.asc()).offset(skip).limit(limit))
    return list(result.scalars().all())


@router.post("", response_model=UserRead, status_code=status.HTTP_201_CREATED)
async def create_user(payload: UserCreate, session: AsyncSession = Depends(get_session)) -> User:
    existing = await session.scalar(select(User).where(User.email == str(payload.email)))
    if existing is not None:
        raise HTTPException(status_code=409, detail="Email already exists")

    row = User(email=str(payload.email), full_name=payload.full_name)
    session.add(row)
    await session.commit()
    await session.refresh(row)
    return row


@router.get("/{user_id}", response_model=UserRead)
async def get_user(user_id: int, session: AsyncSession = Depends(get_session)) -> User:
    row = await session.get(User, user_id)
    if row is None:
        raise HTTPException(status_code=404, detail="User not found")
    return row


@router.put("/{user_id}", response_model=UserRead)
async def update_user(
    user_id: int,
    payload: UserUpdate,
    session: AsyncSession = Depends(get_session),
) -> User:
    row = await session.get(User, user_id)
    if row is None:
        raise HTTPException(status_code=404, detail="User not found")

    updates = payload.model_dump(exclude_unset=True)
    if "email" in updates:
        candidate = str(updates["email"])
        existing = await session.scalar(select(User).where(User.email == candidate, User.id != user_id))
        if existing is not None:
            raise HTTPException(status_code=409, detail="Email already exists")
        row.email = candidate

    if "full_name" in updates:
        row.full_name = updates["full_name"]

    await session.commit()
    await session.refresh(row)
    return row


@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_user(user_id: int, session: AsyncSession = Depends(get_session)) -> None:
    row = await session.get(User, user_id)
    if row is None:
        raise HTTPException(status_code=404, detail="User not found")

    linked_count = await session.scalar(
        select(func.count()).select_from(Transaction).where(Transaction.user_id == user_id)
    )
    if int(linked_count or 0) > 0:
        raise HTTPException(
            status_code=409,
            detail="Cannot delete user with existing transactions",
        )

    await session.delete(row)
    await session.commit()

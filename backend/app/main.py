from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.config import get_settings
from app.database import engine
from app.models import Base, Category, Transaction, User  # noqa: F401  — register metadata
from app.routers.analytics import router as analytics_router
from app.routers.categories import router as categories_router
from app.routers.transactions import router as transactions_router
from app.routers.users import router as users_router


@asynccontextmanager
async def lifespan(_app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        await conn.execute(
            text("ALTER TABLE transactions ADD COLUMN IF NOT EXISTS user_id INTEGER")
        )
        await conn.execute(
            text("ALTER TABLE transactions ADD COLUMN IF NOT EXISTS category_id INTEGER")
        )
        await conn.execute(
            text(
                "CREATE INDEX IF NOT EXISTS ix_transactions_user_id ON transactions (user_id)"
            )
        )
        await conn.execute(
            text(
                "CREATE INDEX IF NOT EXISTS ix_transactions_category_id ON transactions (category_id)"
            )
        )
        await conn.execute(
            text(
                """
                DO $$
                BEGIN
                  IF NOT EXISTS (
                    SELECT 1 FROM pg_constraint WHERE conname = 'fk_transactions_user_id'
                  ) THEN
                    ALTER TABLE transactions
                    ADD CONSTRAINT fk_transactions_user_id
                    FOREIGN KEY (user_id) REFERENCES users (id);
                  END IF;
                END
                $$;
                """
            )
        )
        await conn.execute(
            text(
                """
                DO $$
                BEGIN
                  IF NOT EXISTS (
                    SELECT 1 FROM pg_constraint WHERE conname = 'fk_transactions_category_id'
                  ) THEN
                    ALTER TABLE transactions
                    ADD CONSTRAINT fk_transactions_category_id
                    FOREIGN KEY (category_id) REFERENCES categories (id);
                  END IF;
                END
                $$;
                """
            )
        )
    yield
    await engine.dispose()


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(title="Financial Analytics API", lifespan=lifespan)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/health")
    async def health() -> dict[str, str]:
        return {"status": "ok"}

    app.include_router(transactions_router, prefix="/api")
    app.include_router(users_router, prefix="/api")
    app.include_router(categories_router, prefix="/api")
    app.include_router(analytics_router)

    return app


app = create_app()

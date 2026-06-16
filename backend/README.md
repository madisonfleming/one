# Backend (FastAPI + PostgreSQL)

## Quick start

1. Create and activate virtualenv:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

2. Start PostgreSQL locally:

```bash
docker compose up -d
docker compose ps
```

3. Run API:

```bash
uvicorn app.main:app --reload --port 8000
```

4. Seed demo data (Melbourne late-20s profile):

```bash
python -m scripts.seed
```

If startup fails with `ConnectionRefusedError: [Errno 61]`, PostgreSQL is not running on `localhost:5432` yet.

## Verify DB connectivity

```bash
lsof -nP -iTCP:5432 -sTCP:LISTEN
docker compose logs postgres --tail=50
```

## API endpoints

- `GET /health`
- `GET /api/transactions`
- `POST /api/transactions`
- `GET /api/transactions/{id}`
- `DELETE /api/transactions/{id}`


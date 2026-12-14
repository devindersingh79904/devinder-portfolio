# Architecture — Devinder Portfolio

System view: full-stack AI portfolio + JD-match engine. Frontend (React SPA) ↔ Backend (FastAPI REST `/api/v1`) ↔ PostgreSQL; optional Anthropic Claude LLM for JD matching with offline heuristic fallback.

## Diagram

```mermaid
flowchart LR
  subgraph Browser
    FE[frontend/\nReact 19 + Vite 8] --> Q[TanStack Query\naxios -> services/api.ts]
  end
  subgraph API [backend / FastAPI :8000]
    P[routers/public.py\n/api/v1/*] --> SVC[services/jd_match + llm_jd_match]
    A[routers/admin.py\n/api/v1/admin/* JWT+Bearer] --> REPO[repositories/* SQLAlchemy 2.0]
    M[routers/metadata.py enums]
    SVC --> DB[(PostgreSQL)]
    REPO --> DB
    SVC -. ANTHROPIC_API_KEY .-> CLAUDE[Claude API]
  end
  Q -->|HTTP JSON| P & A
```

## Tech stack

| Layer | Stack | Notes |
|---|---|---|
| Frontend | React 19, TS ~6.0, Vite 8, Tailwind 3, Radix UI + shadcn-style `components/ui`, TanStack Query 5, axios, react-router-dom 7, react-hook-form + zod 4, lucide-react | SPA; routes in `frontend/src/constants/routes.ts`; pages under `src/pages/{public,admin}` |
| Backend | FastAPI, SQLAlchemy 2.0 (async), Pydantic v2, Alembic, slowapi (rate limit), python-jose/JWT, psycopg | Layout: `app/core` config/security/rate_limit, `models`, `schemas`, `repositories`, `services`, `routers` |
| DB | PostgreSQL (`portfolio_db`) via docker-compose or local | 4 ordered migrations `backend/alembic/versions/00*.py` — never autogenerate random names |
| Deploy | docker-compose.yml: postgres → backend → frontend containers; backend entrypoint.sh runs `alembic upgrade head` then optional idempotent seed | |
| External | Anthropic Messages API for JD match (`ANTHROPIC_API_KEY`, `JD_MATCH_MODEL`); auto-fallback to offline keyword heuristic when unset | |

## Request flow (read path)

Browser page component → query hook key from `constants/queryKeys.ts` → `services/api.ts` (axios instance, typed DTOs in `types/*` mirroring Pydantic schemas) → GET `/api/v1/...` → router → repository → model → JSON `APIResponse` envelope (`utils/response.py`). Admin writes use Bearer JWT access token; refresh via httpOnly cookie `/admin/refresh`. Section visibility toggles are enforced server-side (403 on gated endpoints) and hide nav items client-side.

## Environment variables

| Var | Where | Purpose |
|---|---|---|
| `DATABASE_URL` / compose `POSTGRES_*` | root `.env`, backend `.env` | DB connection (compose default `postgresql+psycopg://…@postgres`) |
| `JWT_SECRET_KEY` | both | ≥32 chars & non-placeholder or backend refuses to start |
| `CORS_ALLOWED_ORIGINS`, `ENABLE_DEFAULT_SEED`, `AUTO_SEED_ON_STARTUP` | root/backend | CORS + seed control |
| `UPLOAD_DIR`, `MAX_RESUME_SIZE_MB` | backend | resume upload validation (ext + content-type + magic bytes) |
| `ANTHROPIC_API_KEY`, `JD_MATCH_MODEL` (+ admin Settings page overrides) | runtime/env | LLM JD match engine on/off |
| `VITE_API_BASE_URL`, `VITE_APP_NAME`, `VITE_ENABLE_ANALYTICS` | frontend `.env*` | API base, branding, analytics tracking |

Security invariants: short-lived JWT access token kept in memory only; refresh cookie httpOnly; startup rejects weak `JWT_SECRET_KEY`; rate limiting via slowapi on public/auth endpoints; resumes validated by extension AND content-type AND magic bytes.

Related: [spec.md](spec.md) · [hld.md](hld.md) · [lld.md](lld.md) · [INDEX.md](INDEX.md)
# Docs INDEX — read this first

Minimal-token map of the whole system. Full detail lives behind these links; don't re-scan the codebase until they prove insufficient.

## Doc set
| File | Use for |
|---|---|
| [architecture.md](architecture.md) | diagram, tech stack, data flow, env vars, security invariants |
| [spec.md](spec.md) | implemented vs planned features, API surface, edge cases, gaps→tickets |
| [planning-log.md](planning-log.md) | dated decisions, board/Jira linkage status |
| [deploy-checklist.md](deploy-checklist.md) | prod-readiness audit with per-claim evidence (DP-4) |
| [hld.md](hld.md) / [lld.md](lld.md) | pre-existing human-facing design docs (schema, module layout) |
| ../README.md | canonical setup/run commands (Docker + local) |
| `project.json` | Jira projectKey binding (**not created yet** — pending manual Jira project creation) |

## Entry points & key paths
- Frontend: `frontend/src/main.tsx` → `App.tsx`; pages `src/pages/{public,admin}`; routes/constants `src/constants/`; typed DTOs `src/types/*`; HTTP client `src/services/api.ts`.
- Backend: `backend/app/main.py` wires routers (`routers/public.py`, `admin.py`, `metadata.py`); config/security/rate-limit in `app/core/`; persistence `models+repositories+schemas`; LLM engines `services/llm_jd_match.py` + fallback `services/jd_match.py`.
- Migrations: `backend/alembic/versions/00*.py` — ordered numeric naming only. Scripts: `scripts/create_admin.py`, `seed_portfolio.py`.
- Deploy: root `docker-compose.yml` + per-tier Dockerfiles; backend `entrypoint.sh` auto-migrates/seeds.

## Run / verify commands
```bash
docker compose up -d postgres          # then local backend/frontend per README
uvicorn app.main:app --reload --port 8000   # from backend/, docs at :8000/docs
npm run dev                            # frontend, :5173 | build: npm run build (tsc -b && vite) | lint: npm run lint
alembic upgrade head                    # migrations
pytest                                   # NOT available yet — gap ticket pending
```

## Jira linkage
Site: `devindersingh79904.atlassian.net` · key **DP** bound in [project.json](project.json) · board 35 (7-stage workflow live). Handoff queue = `To Do`: DP-1..DP-5 (see planning-log table; local copies in ../tickets/). Run local loop with `pipeline-orchestrator --mode execute`.
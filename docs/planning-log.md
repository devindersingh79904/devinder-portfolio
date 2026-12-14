# Planning log

## 2026-12-14 — Project bootstrap & docs baseline

**Goal**: link this repo (`devinder-portfolio`) to a dedicated Jira project and give local models minimal-token full-system context via `docs/`.

**Tech stack**: React 19 + TS 6 + Vite 8 + Tailwind 3 + Radix/shadcn-ui + TanStack Query 5 (frontend); FastAPI + SQLAlchemy 2.0 + Pydantic v2 + Alembic + PostgreSQL (backend); Anthropic Claude JD-match with offline heuristic fallback; docker-compose deploy. Details: [architecture.md](architecture.md).

**v1 features (chosen by user: "defaults from audit")**: the app itself is feature-complete per README/docs hld-lld; near-term work = close engineering gaps found in audit:
1. No automated tests at all → backend pytest suite first.
2. No CI workflow → lint/typecheck/test gate.
3. Hand-mirrored API types have no drift guard.
4. Production deployment hardening verification.

**Board columns**: full 7-stage requested — `Planning, To Do, In Dev, Strict Review, QA, Merged to Dev, Done` — matches pipeline-orchestrator/jira-sync gates. Status pending manual board setup (MCP has no create-project op for classic software projects; visible site projects at bootstrap time: only `PARK`).

**Decisions**
- Key `PORTFOLIO`, name "Devinder Portfolio" — chosen by user via Q&A batch. *(creation step: manual, see Open questions)*
- One combined architecture doc split into Frontend/Backend sections rather than separate files — repo already separates code cleanly (`frontend/`, `backend/`) and cross-tier contracts live in one diagram; avoids duplicate maintenance. User may still request splits.
- Kept root README as canonical run/setup guide; docs/ holds machine-facing density maps (INDEX/architecture/spec). Pre-existing [hld.md](hld.md)/[lld.md](lld.md) left untouched.

**Resolution (same day)**: user created the next-gen project manually with key **DP** ("Devinder Portfolio"), board id 35; verified all 7 workflow statuses exist server-side (`listJiraStatuses`) and match the plan. Bound in [project.json](project.json). Chosen key DP ≠ originally proposed PORTFOLIO — accepted as-is.

**Open questions**
- ~~Create Jira project~~ → done, key DP.
- Production HTTPS/reverse-proxy posture still unverified → tracked by DP-4.

**Created tickets** (all → `To Do` handoff queue, each carrying its [1/4] Planning Summary):
| Ticket | Title | Status | Local copy |
|---|---|---|---|
| DP-1 | pytest harness for JD-match heuristic + security helpers | To Do | tickets/DP-1.md |
| DP-2 | GitHub Actions CI gate (lint/typecheck/tests/build) | To Do | tickets/DP-2.md |
| DP-3 | API contract drift guard (OpenAPI vs TS types) | To Do | tickets/DP-3.md |
| DP-4 | production deployment hardening checklist | To Do | tickets/DP-4.md |
| DP-5 | Playwright E2E smoke suite | To Do | tickets/DP-5.md |
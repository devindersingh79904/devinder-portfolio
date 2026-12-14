# Production deployment hardening checklist (DP-4 audit)

Verified against actual files on 2026-12-14; every claim cites its source. ❌ items were fixed inline or filed during this run.

| # | Claim / concern | Verdict | Evidence / action |
|---|---|---|---|
| 1 | `POSTGRES_PASSWORD` required at compose parse time | ✅ | `docker-compose.yml:9` uses `${VAR:?...}` fail-fast interpolation |
| 2 | Backend refuses weak/missing `JWT_SECRET_KEY` | ✅ | `backend/app/core/config.py:55-68` validator raises on placeholder/<32 chars; import-time failure = container won't start (`entrypoint.sh:42` never reached) |
| 3 | DB-wait resilience beyond depends_on | ✅ | `backend/entrypoint.sh:7-32` retry loop prints real connection errors, caps at 60 attempts |
| 4 | Migrations auto-applied before serving | ✅ | `entrypoint.sh:36` `alembic upgrade head`; ordered-number naming rule in README §Setup |
| 5 | Container startup ordering healthy-gated | ✅ | `depends_on.condition: service_healthy` for postgres→backend→frontend chain (compose lines 47-51, 69-71) |
| 6 | Resume uploads persist across rebuilds | ⚠️ advisory | bind mount `./backend/uploads:/app/uploads` survives image rebuild but NOT host deletion — back up that dir + pg_dump regularly; no automation added this run |
| 7 | SPA deep-link refreshes resolve | ✅ | nginx `try_files … /index.html` baked in `frontend/Dockerfile:15` |
| 8 | Frontend points at real backend in prod builds | ✅ | committed `frontend/.env.production` holds the deployed easypanel origin, not localhost (`Vite build-time`) |
| 9 | Refresh cookie secure-by-default | ✅ | compose passes `REFRESH_COOKIE_SECURE:-true`; JWT access TTL default 60 min |
| 10 | Rate limiting present on public/auth endpoints | ✅ (wiring verified, tuning not) | `backend/app/core/rate_limit.py` via slowapi exists and is imported by routers/deps; per-origin prod limits untested → tune after first real traffic |
| 11 | CORS default was wildcard `*` in compose | ❌→fixed | DP-4 changed `CORS_ALLOWED_ORIGINS:-*` to required fail-fast (`:?`) so an unset .env can't silently expose the API cross-origin. Set explicit origins in `.env` (see root `.env.example`). |
| 12 | Exposed ports 5432/8000 publicly | ⚠️ advisory | single-host posture acceptable behind host firewall/reverse proxy; do NOT port-forward Postgres — restrict to internal network if you add one later |
| 13 | Node version parity local(24)/CI(22)/image(20) | ⚠️ minor drift | all satisfy Vite engines today; unify opportunistically when touching Dockerfiles next |
| 14 | Shell script line endings break containers on Windows checkouts | ❌→fixed | DP-5 E2E caught `entrypoint.sh` crash-looping (`env: 'sh\r'`) under autocrlf=true. Root `.gitattributes` now forces `*.sh text eol=lf`; worktree normalized; stack boots healthy. Any future clone is protected by the committed attribute file. |

Open follow-ups filed from this audit: none beyond row 6/12 advisories (deliberately deferred ops tasks, tracked here rather than as new tickets).
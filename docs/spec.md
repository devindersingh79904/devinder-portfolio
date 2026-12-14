# Spec — features & contracts

## Implemented (v1.x shipped)

**Public site**: Home, Projects (+detail), Experience, Education, Skills, Certifications, Contact, JD Match, résumé download, NotFound 404. Per-page SEO (OG/Twitter tags, JSON-LD Person), robots.txt, sitemap. Mobile nav is hamburger-based. Cert status derived from expiry (`Active/Expired/No Expiry`).

**Admin** (`/admin/login`): login w/ change-password; dashboard stats; GenericCrud for portfolio entities with active/inactive toggle; profile + resume upload; Settings page toggling JD match, each public section visibility, analytics; CSV export for contact leads and JD queries. Auth: JWT access (memory) + httpOnly refresh cookie + logout.

**Backend API** `/api/v1`:
- Public: GET `profile`, `projects[/{id}]`, `experience`, `education`, `certifications`, `skills`, `settings`; POST `contact`, `jd-match`, `events` (analytics batch). Resume download endpoint streams stored PDF.
- Admin: POST `login|refresh|logout|change-password`; GET/PUT `profile`, `settings`; POST `profile/resume`; per-entity GET(list)/GET(detail)/POST/PUT/DELETE generated in-loop in `routers/admin.py`; GET jd-queries(+detail delete)+export, contact-leads(+detail delete)+export, `dashboard/stats`.
- Metadata: enums endpoint feeds frontend `constants/enums.ts`.

**JD Match engine**: if LLM configured → Claude call (`services/llm_jd_match.py`); else deterministic keyword heuristic (`services/jd_match.py`). Returns score, skills gap, highlighted projects/experience. Config via env OR admin Settings row.

## Gaps / planned (candidate starter tickets — see planning-log.md)

1. **No automated tests exist** (0 project-level test files). Priority: backend pytest for JD fallback heuristics + auth; frontend vitest for utils/api client.
2. **No CI workflow** (.github has only modernize runtime hooks): add lint+typecheck+tests on push to master/dev.
3. **API contract drift risk**: TS types are hand-mirrored from Pydantic schemas; no codegen or snapshot test guards them. → **Guarded since DP-3**: `backend/scripts/check_api_contract.py` fingerprints every concrete schema model into `scripts/api_snapshot.json`; regenerate after intentional API changes with `python scripts/check_api_contract.py --write` and commit the diff; warn-only CI job flips to blocking once stable.
4. Deployment hardening beyond compose (healthchecks wired? rate-limit tuning per prod origin, HTTPS/reverse proxy notes) — verify before production use.
5. Contact-leads CSV export & analytics retention edge cases (>1M rows pagination export?).

## Edge cases / invariants

- Disabled sections return 403 at API even when called directly; nav hides them.
- Seed scripts never touch analytics/contact/JD data; idempotent by design.
- Migration files must keep ordered numeric naming `NNN_name.py` (rule documented in README §Setup step 4).
- `.env*` gitignored; examples committed (`/.env.example`, `backend/.env.example`, `frontend/.env{,.production}.example`).

Related: [architecture.md](architecture.md) · [INDEX.md](INDEX.md)
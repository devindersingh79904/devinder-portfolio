---
name: code-style
description: Coding standards for the devinder-portfolio repo — frontend (React 19 + TypeScript + Vite + TanStack Query) and backend (FastAPI + SQLAlchemy 2.0 + Pydantic v2). Follow these whenever writing or reviewing code here, especially when adding components, pages, API calls, types, endpoints, repositories, schemas, or services.
---

# devinder-portfolio — Code Style

Follow these rules for every change in this repo. New code must match them, and
existing code touched during a task should be brought in line.

## Golden rules (both stacks)

- **Type everything. Never ship `any`.** ESLint errors on
  `@typescript-eslint/no-explicit-any`. There must be **no** `any`, `as any`, or
  `as unknown as`. If something is genuinely dynamic use `unknown` and narrow, or
  `Record<string, unknown>` — never `any`, `Object`, or `Function`.
- **No lint errors, no type errors, build must pass.** From `frontend/`:
  `npm run lint` · `npx tsc -b` · `npm run build` — all three clean before finishing.
- **Reuse existing types/constants.** Don't invent a shape that already exists in
  `src/types/**` or `app/schemas/**`. Extend the shared type instead of casting at
  the call site.
- **Every API response uses the `APIResponse` envelope**
  (`{ success, message, data, errors, timestamp, correlationId }`). Both sides
  depend on it — never return or expect a bare payload.

---

## Frontend (`frontend/`)

React 19, TypeScript (strict), Vite, TanStack Query v5, axios, Tailwind +
shadcn/ui, react-hook-form + zod, react-router v7. Path alias `@/` → `src/`.

### Types
- No `any`. Use `unknown` + narrowing, a named `interface`/`type`, or
  `Record<string, unknown>` for dynamic form/patch payloads.
- No empty interfaces (`interface X extends Y {}`) — use `type X = Y`.
- Entity types live in `src/types/**` (one entity per file, re-exported from
  `index.ts`); extend `EntityBase` for DB entities.
- Use `LucideIcon` for icon props, `z.ZodTypeAny` for dynamic zod schemas.
- Prefer precise unions over `string` for closed sets — e.g. `FeatureFlag`,
  `SectionId`. A helper like `on(flag: FeatureFlag)` must not take `string`.

### Data fetching — always use the typed `api` façade
The axios response interceptor unwraps every response to its `APIResponse`
envelope. Call the typed helper from `@/services/api`; **never** call `apiClient`
directly (that's reserved for the façade and interceptors).

```ts
import { api } from '@/services/api'
import type { Profile } from '@/types'

// query — useQuery infers ApiResponse<Profile>; read .data.data
const { data: resp } = useQuery({
  queryKey: QUERY_KEYS.PUBLIC_PROFILE,
  queryFn: () => api.get<Profile>(API_ROUTES.PROFILE),
})
const profile = resp?.data                    // Profile | undefined

// mutation — type the variables; return type is inferred
const m = useMutation({
  mutationFn: (body: Partial<Profile>) => api.put<Profile>(API_ROUTES.ADMIN_PROFILE, body),
  onError: (err) => toast.error(err.message), // err is Error by default — don't annotate
})
```

- Never reintroduce the `useQuery<{ data: T }>` workaround or cast a response —
  `api.get<T>()` already returns `Promise<ApiResponse<T>>`.

### Constants & routes
- No magic strings for URLs, routes, query keys, section ids, or analytics events.
  Use `@/constants`: `API_ROUTES`, `ROUTES`, `QUERY_KEYS`, `SECTIONS`,
  `ANALYTICS_EVENTS`, `sectionHref(id)`.

### React
- **No `setState` synchronously inside `useEffect`** (ESLint
  `react-hooks/set-state-in-effect`). Derive during render, seed via `key`, or set
  it in an event handler instead.
- Don't duplicate UI across pages — extract a shared component (see
  `components/layout/PortfolioNav.tsx`, shared by Home and PublicLayout).
- Keep shadcn `ui/` primitives as-is; when a file must export a non-component
  (e.g. `buttonVariants`) add a scoped
  `// eslint-disable-next-line react-refresh/only-export-components` rather than
  weakening the rule globally.
- Use the scoped logger (`@/lib/logger`, `logger.child('scope')`) — never raw
  `console.*` in feature code.

### Styling & responsiveness
- Public site styling lives in `src/pages/public/portfolio.css`, scoped under `.pf`
  with CSS variables for the light/dark palettes. Add variables — never hardcode colors.
- Mobile-first. Verify at ≤420 / ≤640 / ≤760 / ≤900px. Grids collapse to one
  column, long text gets `overflow-wrap`, and **nothing may cause horizontal page
  scroll**.
- **Never solve a too-wide mobile nav/toolbar with horizontal scrolling** — it
  hides items with no affordance. Collapse behind a hamburger/drawer instead
  (mobile-only, desktop layout untouched).

---

## Backend (`backend/`)

FastAPI, SQLAlchemy 2.0, Pydantic v2, Alembic, python-jose (JWT), slowapi.
Respect the layering — no shortcuts across layers:
`routers → services → repositories → models`, with `schemas` for I/O and `core`
for cross-cutting concerns.

### Types & schemas
- Full type hints on every signature and return. Prefer concrete types and
  `TypeVar`/`Generic` over `Any`; only use `typing.Any` at a genuine boundary
  (e.g. the `success_response(data: Any)` helper).
- All request/response bodies are **Pydantic v2** models in `app/schemas/**`.
  Never return raw dicts or ORM objects from a router.
- Wrap responses with `success_response(...)` from `app/utils/response.py`;
  list endpoints return `PaginationData[T]`.
- Raise the typed errors in `app/core/exceptions.py` — no ad-hoc error dicts.

### Layering
- **Routers**: thin — validate via Pydantic, call a service/repository, wrap in
  `success_response`. No business logic, no direct SQL. Dependencies via
  `app/routers/deps.py`.
- **Repositories**: all DB access; extend the generic `BaseRepository`.
- **Services**: business logic (e.g. `jd_match`, `llm_jd_match`).
- **Models**: SQLAlchemy 2.0 declarative. Schema changes go through an **Alembic
  migration** — never hand-edit the DB.

### Conventions
- Config via `app/core/config.py` (pydantic-settings). Never hardcode secrets or URLs.
- Every request carries a correlation id (`app/core/correlation.py`); include it in
  logs (responses already do via `success_response`).
- Use `app/core/logging_config.py` — no bare `print`.
- Wire-format field names are **camelCase** to match the frontend types, even though
  Python is snake_case — keep Pydantic aliases consistent.
- Seed data lives in `app/core/default_seed_data.py` and is applied idempotently by
  `scripts/seed_portfolio.py` (projects upsert by `seed_key`, skills by
  name+category). Give every new project a stable `seed_key`.

### Public content safety
Anything that renders on the public site (seed descriptions, project copy) must not
expose admin/login paths, auth flow details, or credentials.

---

## Before you finish
1. `cd frontend && npm run lint && npx tsc -b && npm run build` → all clean.
2. `grep -rnE ':\s*any\b|as any|as unknown as|:\s*(Object|Function)\b' frontend/src`
   → no hits.
3. New/changed endpoints return `APIResponse`; DB changes have an Alembic migration.
4. New shapes added to `src/types/**` or `app/schemas/**` and reused, not re-declared.
5. UI changes checked at mobile widths with no horizontal page scroll.

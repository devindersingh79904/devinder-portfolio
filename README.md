# AI-Powered Personal Portfolio & JD Matcher

A production-ready full-stack portfolio website featuring an AI-powered Job Description (JD) matching engine for HR professionals and recruiters. 

Built with **FastAPI**, **PostgreSQL**, **React**, **Vite**, **Tailwind CSS**, and a bespoke Admin Dashboard.

> 📚 Architecture & feature maps live in [`docs/INDEX.md`](docs/INDEX.md).

## Features

- **Public Portfolio**: Showcase your projects, experience, **education**, **skills**, and certifications — each with its own page and top navigation.
- **Dynamic Contact Page**: Email, phone, LinkedIn, GitHub, location, and a résumé download — all driven by the admin-editable profile (no lead form).
- **JD Match Engine**: HR professionals paste a Job Description to get a match score, skills-gap analysis, and highlighted relevant projects/experience. **LLM-powered via Claude** (`ANTHROPIC_API_KEY` / `JD_MATCH_MODEL`), with an automatic fallback to an offline keyword heuristic when no key is configured. The API key, model, and on/off switch are configurable from env **or** the admin Settings page.
- **Site Settings & Feature Toggles**: An admin Settings page toggles JD Match and the visibility of each public section (Projects, Skills, Experience, Education, Certifications, Contact, Résumé) and analytics. Disabled sections are hidden in the nav and gated (403) at the API.
- **Admin Dashboard**: Full CRUD management of portfolio content (two-way active/inactive toggle), JD query analytics, contact leads, resume uploads, and **CSV export**. Includes an in-panel **change-password** form.
- **Seeded Admin**: Auto-created on startup from `DEFAULT_ADMIN_EMAIL` / `DEFAULT_ADMIN_PASSWORD` (admin URL: `/admin/login`).
- **Hardened Auth**: Short-lived JWT access token (in memory) + a long-lived **httpOnly refresh-cookie** with `/admin/refresh` and `/admin/logout`.
- **Analytics**: Page views, project clicks, resume downloads, contact, and JD-match submissions are tracked (gated by `VITE_ENABLE_ANALYTICS` and the admin analytics toggle).
- **Certification Status**: Derived automatically from the expiry date (`Active` / `Expired` / `No Expiry`).
- **Resume Management**: PDF upload validated by extension, content-type, **and magic bytes**, with a configurable size limit (`MAX_RESUME_SIZE_MB`).
- **SEO**: Per-page Open Graph / Twitter tags, JSON-LD `Person` data, `robots.txt`, and `sitemap.xml`.
- **Rate Limiting**: Protection against abuse on public/auth endpoints using `slowapi`.

> **Reproducibility**: `backend/requirements.txt` is version-pinned and a `backend/.dockerignore` keeps developer `.env`/venv out of the image (so the container uses the compose-provided `DATABASE_URL=…@postgres`). The frontend builds with `npm ci`.

## Environment Variables (.env)

> **Note:** `.env` files are explicitly ignored in `.gitignore` to prevent sensitive credentials from leaking into source control. Copy the provided `.env.example` files and fill in **strong** secrets.

> **Security:** `JWT_SECRET_KEY` is validated at startup. It must be at least 32 characters and must not be a known placeholder (e.g. `change-me-in-production`); otherwise the backend refuses to start.

### Docker (project root)

For containerized runs, copy the root example and set strong secrets:

```bash
cp .env.example .env
# then edit .env and set, at minimum:
#   POSTGRES_PASSWORD   (strong password)
#   JWT_SECRET_KEY      (>= 32 chars, e.g. `openssl rand -hex 32`)
```

```env
POSTGRES_DB=portfolio_db
POSTGRES_USER=postgres
POSTGRES_PASSWORD=replace-with-strong-password

JWT_SECRET_KEY=replace-with-at-least-32-character-secret
CORS_ALLOWED_ORIGINS=http://localhost:5173
ENABLE_DEFAULT_SEED=true
AUTO_SEED_ON_STARTUP=false

VITE_API_BASE_URL=http://localhost:8000/api/v1
```

### Local backend (non-Docker)

```bash
cp backend/.env.example backend/.env
```

```env
DATABASE_URL=postgresql+psycopg://postgres:password@localhost:5432/portfolio_db
JWT_SECRET_KEY=replace-with-at-least-32-character-secret
JWT_EXPIRE_MINUTES=1440

ENABLE_DEFAULT_SEED=true
AUTO_SEED_ON_STARTUP=false
UPLOAD_DIR=uploads/resume
MAX_RESUME_SIZE_MB=10
```

### Local frontend (non-Docker)

```bash
cp frontend/.env.example frontend/.env
```

```env
VITE_API_BASE_URL=http://localhost:8000/api/v1
VITE_APP_NAME="Devinder Portfolio"
VITE_ENABLE_ANALYTICS=true
```

## Step-by-Step Setup Instructions

### 1. Prerequisites
- Docker & Docker Compose
- Node.js (v18+)
- Python (3.12+)

### 2. Database & Backend Setup

1. Start the PostgreSQL database using Docker Compose:
   ```bash
   docker compose up -d postgres
   ```
2. Navigate to the backend directory and set up a virtual environment:
   ```bash
   cd backend
   python -m venv .venv
   source .venv/bin/activate
   ```
3. Install backend dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Run Alembic migrations to initialize the database tables. We have exactly specified the initial schema manually:
   ```bash
   alembic upgrade head
   ```
   **Important Migration Naming Rule:**
   Do not use autogenerated random revision names. Use strict ordered naming:
   ```txt
   001_initial_schema.py
   002_add_new_field.py
   003_update_jd_queries.py
   ```
5. Seed the initial admin user:
   ```bash
   python scripts/create_admin.py admin@example.com yourpassword "Admin User"
   ```
6. Seed default portfolio data:
   ```bash
   python scripts/seed_portfolio.py
   ```
   *Note: `ENABLE_DEFAULT_SEED=true` allows default portfolio seed; `ENABLE_DEFAULT_SEED=false` makes the seed exit safely. Set `AUTO_SEED_ON_STARTUP=true` to run the (idempotent) seed automatically on application startup — handy for containers — otherwise seed manually with the command above. The seed only populates portfolio content (profile, skills, experience, projects, education, certifications); it never touches analytics, contact leads, or JD queries.*

### 3. Frontend Setup

1. Navigate to the frontend directory:
   ```bash
   cd ../frontend
   ```
2. Install frontend dependencies:
   ```bash
   npm install
   ```

## Step-by-Step Execution Instructions

### Local Development

1. **Start the Backend server**:
   From the `backend` directory, run:
   ```bash
   uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
   ```
   The API will be available at `http://localhost:8000`. You can view the Swagger UI at `http://localhost:8000/docs`.

2. **Start the Frontend development server**:
   From the `frontend` directory, run:
   ```bash
   npm run dev
   ```
   The website will be available at `http://localhost:5173`.

### Docker Production Deployment

You can run the frontend, backend, and postgres services fully containerized:

```bash
# From the project root — create and fill in .env first (strong POSTGRES_PASSWORD + JWT_SECRET_KEY)
cp .env.example .env
docker compose up -d --build
```

> The backend refuses to start if `JWT_SECRET_KEY` is missing/weak, and compose requires `POSTGRES_PASSWORD` — both must be set in `.env`.

On startup the backend container automatically:
1. Waits for Postgres to be healthy (compose `healthcheck` + `depends_on`).
2. Runs `alembic upgrade head` (via `entrypoint.sh`).
3. Seeds default portfolio data when `AUTO_SEED_ON_STARTUP=true` (the default in `docker-compose.yml`).

So no manual migration/seed step is required. The `./backend/uploads` directory is mounted for persistent resume storage.

To create the initial admin user inside the running container:
```bash
docker compose exec backend python scripts/create_admin.py admin@example.com yourpassword "Admin User"
```

To (re)seed default portfolio data manually:
```bash
docker compose exec backend python scripts/seed_portfolio.py
```

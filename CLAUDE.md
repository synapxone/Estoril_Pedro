# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Full-stack multi-tenant SaaS application for talent agency management. Agencies manage actors/talent (agenciados), create proposals (projetos), schedule filming days, and track payments.

## Commands

### Frontend (Next.js)
```bash
cd frontend
npm run dev      # Start dev server at localhost:3000
npm run build    # Production build
npm run lint     # Run ESLint
```

### Backend (Django)
```bash
# Activate virtual environment first
source venv/bin/activate

python manage.py runserver          # Start API server at localhost:8000
python manage.py migrate            # Apply database migrations
python manage.py makemigrations     # Create new migrations after model changes
python manage.py createsuperuser    # Create admin user
```

Both servers must run simultaneously for full functionality.

## Architecture

### Frontend (`frontend/src/`)

- **`app/`** — Next.js App Router pages. Routes: `/login`, `/dashboard`, `/dashboard/agenciados`, `/dashboard/agenciados/novo`, `/dashboard/agenciados/[id]`, `/dashboard/propostas`
- **`contexts/AuthContext.tsx`** — Global auth state via React Context. Wraps the app and exposes `useAuth()` hook with `user`, `login()`, `logout()`.
- **`lib/api.ts`** — Axios instance pre-configured with JWT interceptors. Exports grouped API objects: `authAPI`, `agenciadosAPI`, `propostasAPI`, `tenantsAPI`. Automatically refreshes access tokens on 401 responses using the refresh token from cookies.
- Path alias `@/` maps to `src/`.

### Backend (Django)

Three Django apps, each self-contained with models, serializers, views (ViewSets), and URLs:

- **`accounts/`** — `Tenant` (agency) and `UserProfile` models. Handles registration, JWT auth at `/api/token/` and `/api/token/refresh/`.
- **`talents/`** — `UserInfo` (agenciado profiles) with physical attributes, status, department tags, skills, notes, work history, languages, payments.
- **`proposals/`** — `PropostaFig` (project), `DiaFilmagem` (filming day), `AgenciadoDia` (talent-to-day assignments), `CrowdDia` (crowd leader assignments), email templates.

URL namespacing: `/api/accounts/`, `/api/talents/`, `/api/proposals/`.

### Multi-tenancy

Every model is scoped to a `Tenant`. The authenticated user's `UserProfile.tenant` determines which records are visible. All ViewSets filter querysets by the request user's tenant.

### Authentication Flow

1. POST `/api/token/` → returns `access` and `refresh` JWT tokens
2. Tokens stored in cookies via `js-cookie`
3. Axios interceptors attach `Authorization: Bearer <access>` to every request
4. On 401, interceptor calls `/api/token/refresh/` automatically before retrying

## Key Configuration

- **API base URL:** `http://localhost:8000/api` (hardcoded in `frontend/src/lib/api.ts`)
- **CORS:** Django allows `http://localhost:3000` only (`backend/settings.py`)
- **Database:** SQLite (`db.sqlite3`) for development
- **Media files:** Uploaded to `media/` directory, served at `/media/` in DEBUG mode
- **Auth default:** All DRF endpoints require `IsAuthenticated` unless overridden

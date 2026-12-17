# Nigrani

**Every Project. Every Rupee. Every Ground Reality.**

Nigrani is an evidence-led Public Infrastructure Monitoring, Geo-Tagged Evidence Verification, and Government Fund Audit Platform built on the MERN stack (MongoDB, Express.js, React.js, Node.js) with an isolated Python FastAPI verification microservice.

## Current Stage: Phase 1 — Foundation

Phase 1 establishes the core platform infrastructure and security model:

- Independent three-tier repository layout (`frontend/`, `backend/`, `ai-service/`)
- Express.js REST API connected to MongoDB via Mongoose
- JWT authentication with `httpOnly` refresh token cookies, token rotation, and reuse family revocation
- Server-side Role-Based Access Control (`admin`, `official`, `auditor`, `citizen`)
- Official and auditor registration approval workflow (`pending` -> `active` / `rejected` / `suspended`)
- Active session inspection and remote session revocation
- Immutable `ActivityLog` audit trail for authentication and administrative actions
- Python FastAPI microservice foundation (`GET /health`) with OpenCV, Pillow, ImageHash, and Scikit-learn installed
- Responsive React + Vite + Tailwind CSS frontend with public overview, authentication flows, and role workspaces

## Repository Structure

```text
Nigrani AI/
├── frontend/       # React 19 + Vite + Tailwind CSS + TanStack Query UI
├── backend/        # Node.js + Express + Mongoose + JWT + Zod REST API
├── ai-service/     # Python + FastAPI + OpenCV + ImageHash + Scikit-learn
└── README.md
```

## Prerequisites

- Node.js 20+ and npm
- MongoDB 8+ running locally (default `mongodb://127.0.0.1:27017/nigrani_ai`) or MongoDB Atlas URI
- Python 3.11+

## Environment Setup

Copy the example files before running locally:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
cp ai-service/.env.example ai-service/.env
```

Set strong 64-character random values for `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` in `backend/.env`.

For email sign-in and email verification at registration, set `RESEND_API_KEY` and `RESEND_FROM` in
`backend/.env`. Use a sender domain verified in Resend for delivery to real addresses. Judge IDs work
in development by default; hosted demos must set `DEMO_AUTH_ENABLED=true` and seed the demo users.

## Running Services Locally

### 1. Backend API (`http://localhost:5000`)

```bash
cd backend
npm install
npm run dev
```

Seed demonstration accounts (labeled as `DEMONSTRATION DATA` in MongoDB):

```bash
cd backend
npm run seed:users
npm run seed:projects
```

The seeded judge IDs are `JUDGE-CITIZEN-01`, `JUDGE-AUDITOR-01`, `JUDGE-OFFICIAL-01`, and
`JUDGE-ADMIN-01`. The admin demo account can create additional fictional profiles and shareable IDs
from **Judge Demo Accounts**. Keep judge access enabled only on the presentation environment.

### 2. Python AI Microservice (`http://localhost:8000`)

```bash
cd ai-service
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 3. React Frontend (`http://localhost:5173`)

```bash
cd frontend
npm install
npm run dev
```

## Phase 1 REST API Endpoints

All responses follow a consistent JSON envelope:
- Success: `{ "success": true, "message": "...", "data": ..., "meta"?: ... }`
- Error: `{ "success": false, "error": { "code": "...", "message": "...", "details"?: ... } }`

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/health` | Public | Express, MongoDB ping, and AI service reachability check |
| `POST` | `/api/auth/register` | Public | Register `citizen` (active) or `official`/`auditor` (pending approval) |
| `POST` | `/api/auth/login` | Public | Authenticate user, issue access JWT + `httpOnly` refresh cookie |
| `POST` | `/api/auth/otp/request` | Public | Send a random 6 digit sign-in or registration code through Resend |
| `POST` | `/api/auth/otp/verify` | Public | Verify a one-time code and start an authenticated session |
| `POST` | `/api/auth/demo-login` | Public, demo enabled | Start a session using a judge access ID for a seeded demo account |
| `POST` | `/api/auth/refresh` | Cookie/Token | Rotate refresh token and detect token reuse |
| `POST` | `/api/auth/logout` | Cookie/Token | Revoke active refresh session and clear cookie |
| `POST` | `/api/auth/logout-all` | Authenticated | Revoke all active sessions for current user |
| `GET` | `/api/auth/me` | Authenticated | Retrieve current user profile & active session count |
| `PUT` | `/api/auth/me` | Authenticated | Update profile metadata (`name`, `phone`, `department`, `designation`) |
| `POST` | `/api/auth/change-password` | Authenticated | Change password and revoke other sessions |
| `POST` | `/api/auth/forgot-password` | Public | Generate password reset token (dispatched via SMTP when configured) |
| `POST` | `/api/auth/reset-password` | Public | Complete password reset using valid token |
| `POST` | `/api/auth/verify-email` | Public | Verify account email using verification token |
| `GET` | `/api/auth/sessions` | Authenticated | List active login sessions |
| `DELETE` | `/api/auth/sessions/:sessionId` | Authenticated | Revoke a specific session |
| `GET` | `/api/auth/activity` | Authenticated | Paginated personal `ActivityLog` entries |
| `GET` | `/api/dashboard/overview` | Authenticated | Live role dashboard summary from MongoDB |
| `GET` | `/api/admin/dashboard` | Admin | Live user counts, pending approval queue, and recent platform logs |
| `GET` | `/api/admin/users` | Admin | Filterable, paginated user directory |
| `GET` / `POST` | `/api/admin/demo-users` | Admin | List demo profiles or create a fake judge account and access ID |
| `GET` | `/api/admin/users/:id` | Admin | Detailed user record, active sessions, and recent logs |
| `PATCH` | `/api/admin/users/:id` | Admin | Approve, reject, suspend, or assign districts/panchayats |
| `GET` | `/api/admin/activity-logs` | Admin | Filterable, paginated immutable `ActivityLog` viewer |
| `GET` | `/api/projects/meta` | Public / Optional Auth | Categories, statuses, transitions, districts, and auditors |
| `GET` | `/api/projects` | Public / Optional Auth | Search, filter, paginate public/role-visible projects |
| `POST` | `/api/projects` | Official / Admin | Register project, generate permanent ID, initialize budget |
| `GET` | `/api/projects/:id` | Public / Optional Auth | Project detail, metrics, budget, and role transitions |
| `PUT` | `/api/projects/:id` | Official / Admin | Edit project metadata, coordinates, and documents |
| `PATCH` | `/api/projects/:id/status` | Official / Auditor / Admin | Role-gated status lifecycle transition with audit reason |
| `PATCH` | `/api/projects/:id/assign-auditor` | Admin | Assign an active auditor to a project |
| `GET` | `/api/projects/:id/timeline` | Public / Optional Auth | Chronological status, tranche, and revision history |
| `GET` | `/api/projects/:id/statistics` | Public / Optional Auth | Financial utilization, delay days, and gap metrics |
| `GET` | `/api/projects/:id/budget` | Public / Optional Auth | Project budget ledger and tranches |
| `POST` | `/api/projects/:id/budget/tranches` | Official / Admin | Record fund release tranche and sync released funds |
| `PUT` | `/api/projects/:id/budget` | Official / Admin | Update sanctioned/expenditure figures with revision reason |
| `GET` / `POST` | `/api/panchayats` | Public / Admin | List or register Gram Panchayats |
| `GET` / `POST` | `/api/contractors` | Auth / Official+Admin | List or register contractors |

## Deploy to Render (Blueprint)

This repository includes a root [`render.yaml`](./render.yaml) Blueprint configuring all three services cleanly:

1. **`nigrani-web`** — Render Static Site (`frontend/`, builds `dist/` with SPA fallback rewrite `/* -> /index.html`).
2. **`nigrani-api`** — Render Node.js Web Service (`backend/`, runs `npm start`, health check `/api/health`, auto-seeds demo projects and `AUTHOR-NIGRANI-01` / `JUDGE-*` accounts on an empty database when `AUTO_SEED_DEMO=true`).
3. **`nigrani-ai`** — Render Python Web Service (`ai-service/`, runs FastAPI with `opencv-python-headless`, health check `/health`).

When importing the repository as a **Render Blueprint**, provide only:
- `MONGODB_URI`: your MongoDB Atlas connection string
- `RESEND_API_KEY`: your Resend API key for live 6-digit OTP email delivery

## Verification & Automated Tests

```bash
# Frontend production build
cd frontend && npm run build

# Backend Vitest + Supertest integration tests (requires running MongoDB)
cd backend && npm test

# AI Service Pytest suite
cd ai-service && .\.venv\Scripts\python.exe -m pytest -v
```

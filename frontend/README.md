# FinWise AI – Frontend (Member 1)

**Stack:** React.js 18 (Vite 6), React Router 6, Lucide Icons, Vitest + React Testing Library  
**Branch:** `feature/frontend`  
**Port:** `3000`

## Pages & Features

- **Authentication (`/login`, `/register`):** Form validation, password strength indicator, visibility toggles, and protected routing.
- **Financial Overview Dashboard (`/dashboard`):** Income/expense/subscription KPIs, derived month-over-month income change, 6-month cashflow bar chart, category donut chart, upcoming renewals, AI alert banner, and loading/retry states.
- **Subscription Intelligence (`/subscriptions`):** Status filters (`All Plans`, `Needs Attention`, `Active`, `Cancelled`), unused vs. duplicate savings breakdown, AI scan trigger, keep/cancel/restore actions, and loading/error handling.
- **Income & Expense Tracker (`/transactions`):** Search, type filter, filtered totals, add transaction modal, RFC-style CSV import (quoted fields & escaped quotes), delete, and loading/error handling.
- **Budgets, Debts & Goals (`/planning`):** Monthly category budgets (create budget), financial goals (create goal + `+$100` quick boost), debt management (add debt + log payment), and loading/error handling.
- **AI Financial Assistant (`/assistant`):** Conversational chat UI with Markdown formatting, typing indicator, duplicate-submit guard, error/retry handling, and auto-scroll.
- **Profile & Settings (`/settings`):** Profile editing, currency & notification preferences, password change validation, local mock persistence, and sign out.

## Before You Start

1. Read [docs/project-architecture.md](../docs/project-architecture.md) (§2.1).
2. Read [docs/integration-guide.md](../docs/integration-guide.md) and [backend/README.md](../backend/README.md) for planned API routes and environment variables.

## Setup, Development, Tests & Build

```powershell
cd frontend
npm install
npm run dev       # Starts Vite dev server on http://localhost:3000
npm test          # Runs Vitest unit & component tests
npm run build     # Builds production bundle into dist/
```

> **Windows PowerShell note:** If `npm` is blocked by execution policy (`npm.ps1`), use `npm.cmd install`, `npm.cmd run dev`, `npm.cmd test`, and `npm.cmd run build`.

## Environment Variables & Integration Status

Copy [frontend/.env.example](./.env.example) to `frontend/.env.local` (never commit `.env` files):

| Variable | Default | Purpose |
|---|---|---|
| `VITE_USE_MOCKS` | `true` (when not `'false'`) | Runs standalone with separate mock data in `src/services/mockData.js` and local browser persistence |
| `VITE_API_BASE_URL` | `http://localhost:4000/api/v1` | Planned backend REST API base URL |

- **Current Status (Mock Mode):** Live backend integration is **pending backend availability** (the backend module in `backend/` is not implemented/running yet). Keep `VITE_USE_MOCKS=true` until Member 2's backend is merged and running on `http://localhost:4000/api/v1`.
- **When Backend Is Ready:** Set `VITE_USE_MOCKS=false` and `VITE_API_BASE_URL=http://localhost:4000/api/v1` in `frontend/.env.local`.

## Deliverable Checklist

- [x] Responsive UI across mobile, tablet, and desktop
- [x] Calls backend `/api/v1/*` only (no direct DB or AI engine access)
- [x] Loading, error, retry, and duplicate-submit protection across pages
- [x] Module unit/component tests (`vitest`) + production build (`vite build`)

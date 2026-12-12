# FinWise AI – Frontend (Member 1)

**Stack:** React.js (Vite), HTML, CSS, JavaScript  
**Branch:** `feature/frontend`  
**Port:** `3000`

## Purpose

User-facing application covering:
- **Authentication** (`/login` — Sign In & Registration)
- **Financial Overview Dashboard** (`/dashboard` — KPIs, 6-month cashflow chart, spending donut, upcoming renewals, AI alert banner)
- **Subscription Intelligence** (`/subscriptions` — active/unused/duplicate plans, AI scan trigger, cancel/keep/restore actions)
- **Income & Expense Tracker** (`/transactions` — search/filter, add transaction modal, CSV import, delete)
- **Budgets, Debts & Goals** (`/planning` — category budgets, debt APR tracker, goal progress & quick boosts)
- **AI Financial Assistant** (`/assistant` — contextual chat UI proxied via `/api/v1/assistant/messages`)

## Before you start

1. Read [docs/project-architecture.md](../docs/project-architecture.md) (§2.1).
2. Read [docs/integration-guide.md](../docs/integration-guide.md) for API endpoints and env vars.

## Setup & Commands

```bash
cd frontend
npm install
# Optional: copy .env.example to .env.local (defaults to Mock Mode when VITE_USE_MOCKS is not 'false')
npm run dev       # Starts Vite dev server on http://localhost:3000
npm test          # Runs Vitest unit tests
npm run build     # Builds production bundle into dist/
```

### Switching between Mock Mode and Live Backend
- **Mock Dev Mode (default):** `VITE_USE_MOCKS=true` (works standalone without Member 2's backend).
- **Live Backend Mode:** set `VITE_USE_MOCKS=false` and `VITE_API_BASE_URL=http://localhost:4000/api/v1` in `frontend/.env.local`.

## Deliverable checklist

- [x] Responsive UI per development plan Phase 3
- [x] Calls backend `/api/v1/*` only (no direct AI or DB)
- [x] Module tests (`vitest`) + production build (`vite build`)

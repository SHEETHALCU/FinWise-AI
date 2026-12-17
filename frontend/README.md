# FinWise AI – Frontend (Member 1)

**Stack:** React.js 18 (Vite 6), React Router 6, Lucide Icons, Vitest + React Testing Library  
**Branch:** `feature/frontend`  
**Port:** `3000`

The browser talks only to the Spring Boot API. It does not call MongoDB or the Python AI engine directly.

## Pages & Features

- **Authentication (`/login`, `/register`):** Form validation, password strength indicator, visibility toggles, and protected routing. A missing or rejected token returns the user to `/login`.
- **Financial Overview Dashboard (`/dashboard`):** Income, expense, and recurring-subscription KPIs from live transactions and subscriptions, a cashflow chart derived from transactions, a category donut, upcoming renewals, an AI alert banner, and loading/retry states.
- **Subscription Intelligence (`/subscriptions`):** Status filters (`All Plans`, `Needs Attention`, `Active`, `Cancelled`), unused vs. duplicate savings, AI scan, create/edit/cancel/restore/delete, and **Mark as Paid**. Creating a plan stores the recurring cost only. Mark as Paid records one expense for that billing cycle, advances the next payment date, and leaves budget totals to the matching expense category.
- **Income & Expense Tracker (`/transactions`):** Search, type filter, filtered totals, add/edit/delete, and RFC-style CSV import (one `POST /transactions` per row).
- **Budgets, Debts & Goals (`/planning`):** Monthly category budgets, savings goals (including a quick contribution), and debts (add debt and log a payment), with loading and error handling.
- **AI Financial Assistant (`/assistant`):** Chat UI with Markdown formatting, suggested prompts, typing indicator, duplicate-submit guard, error/retry, and new chat. Reply text is whatever `POST /assistant/messages` returns.
- **Profile & Settings (`/settings`):** Profile editing, currency and notification preferences, and sign out. Password change works in mock mode only; the live API has no password endpoint, and the page says so.

## Before You Start

1. Read [docs/project-architecture.md](../docs/project-architecture.md) (§2.1).
2. Read [docs/integration-guide.md](../docs/integration-guide.md) and [backend/README.md](../backend/README.md) for the API routes this app calls.

Run MongoDB and the Spring Boot API (`http://localhost:4000`) before using the app in live mode. The assistant also needs the AI engine, which the backend calls.

## Setup, Development, Tests & Build

```powershell
cd frontend
npm install
npm run dev       # Starts Vite dev server on http://localhost:3000
npm test          # Runs Vitest unit & component tests (mock mode)
npm run build     # Builds production bundle into dist/
```

> **Windows PowerShell note:** If `npm` is blocked by execution policy (`npm.ps1`), use `npm.cmd install`, `npm.cmd run dev`, `npm.cmd test`, and `npm.cmd run build`.

## Environment Variables & Integration Status

Copy [frontend/.env.example](./.env.example) to `frontend/.env.local` only when you need a local override (never commit `.env` files). With no env file, the app uses the defaults below.

| Variable | Default | Purpose |
|---|---|---|
| `VITE_USE_MOCKS` | `false` | Live API. Set to `true` to use `src/services/mockData.js` and browser `localStorage` instead of the backend. Vitest sets this to `true`. |
| `VITE_API_BASE_URL` | `http://localhost:4000/api/v1` | Spring Boot REST base URL |

Live mode is on unless `VITE_USE_MOCKS` is exactly `true`. `.env.example` sets `VITE_USE_MOCKS=false`.

Calls go to `/api/v1` only:

- `GET /health`
- `POST /auth/register`, `POST /auth/login`, `GET /auth/me`
- `GET/PUT /users/me`, `PATCH /users/me/preferences`
- `GET/POST /transactions`, `PUT/DELETE /transactions/{id}`
- `GET/POST /subscriptions`, `GET/PUT/DELETE /subscriptions/{id}`, `POST /subscriptions/refresh`
- `GET/POST/PUT/DELETE` for `/budgets`, `/debts`, and `/goals`
- `GET/POST /assistant/sessions`, `POST /assistant/messages`

Mark as Paid is composed in the client: one `POST /transactions`, then `PUT /subscriptions/{id}` with `lastChargedDate` and the next renewal date. The backend recomputes the matching budget from that expense.

## Known limitations

- **Password change** is mock-only. Live mode shows that the backend API does not support it.
- **Assistant wording** for suggested prompts is produced by the AI engine through the backend. The frontend sends the prompt and renders the reply.

## Deliverable Checklist

- [x] Responsive UI across mobile, tablet, and desktop
- [x] Calls backend `/api/v1/*` only (no direct DB or AI engine access)
- [x] Loading, error, retry, and duplicate-submit protection across pages
- [x] Module unit/component tests (`vitest`) + production build (`vite build`)

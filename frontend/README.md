# FinWise AI – Frontend (Member 1)

**Stack:** React.js, HTML, CSS, JavaScript  
**Branch:** `feature/frontend`

## Purpose

User-facing app: auth, dashboard, subscriptions, transactions, budgets, goals, AI chat UI.

## Before you start

1. Read [docs/project-architecture.md](../docs/project-architecture.md) (§2.1).
2. Read [docs/integration-guide.md](../docs/integration-guide.md) for API endpoints and env vars.

## Setup (once `package.json` exists)

```bash
cd frontend
npm install
# Copy repo root .env.example to repo root .env and set VITE_API_BASE_URL
npm run dev
# or: npm start — use the script defined in package.json
```

## Deliverable checklist

- [ ] Responsive UI per development plan Phase 3
- [ ] Calls backend `/api/v1/*` only (no direct AI or DB)
- [ ] Module tests + green CI job on PR
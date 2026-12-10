# FinWise AI – Backend (Member 2)

**Stack:** Node.js, Express.js, REST  
**Branch:** `feature/backend`

## Purpose

Authentication, business APIs, MongoDB access (e.g. Mongoose), orchestration of the AI engine.

## Before you start

1. [docs/project-architecture.md](../docs/project-architecture.md) (§2.2)
2. [docs/integration-guide.md](../docs/integration-guide.md)
3. Coordinate collections/models with `database/` before locking Mongoose schemas.

## Setup (once `package.json` exists)

```bash
cd backend
npm install
cp ../.env.example ../.env
npm run dev
```

## Deliverable checklist

- [ ] `GET /api/v1/health`
- [ ] Auth + core REST domains (transactions, subscriptions, assistant proxy)
- [ ] OpenAPI spec in `docs/openapi.yaml` when routes stabilize
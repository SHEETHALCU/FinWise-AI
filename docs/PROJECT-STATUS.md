# FinWise AI – project status (as of repo on `main`)

Honest snapshot for demos, reports, and DevOps handoff. **Not** a claim of full production integration.

## Run the website (fastest demo — no backend required)

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:3000 · **Mock mode is on by default** (`VITE_USE_MOCKS=true` in `frontend/.env.example`).

Whole stack in Docker (UI uses mock data inside the image; backend and AI still start):

```powershell
docker compose -f docker/docker-compose.yml up -d --build
```

Stop any local `npm run dev` first so port 3000 is free. Then open http://localhost:3000 (`aarav@finwise.ai` / `demo1234`). Health: http://localhost:4000/api/v1/health and http://localhost:8000/health.

Optional live stack without Docker:

| Service | Command | Port |
|---------|---------|------|
| MongoDB | `powershell -ExecutionPolicy Bypass -File .\docker\setup-mongo.ps1` | 27017 |
| Backend | `cd backend` → `.\mvnw.cmd spring-boot:run` | 4000 |
| AI engine | `cd ai-engine` → `uvicorn app.main:app --port 8000` | 8000 |
| Frontend (live) | `VITE_USE_MOCKS=false` in `frontend/.env.local` | 3000 |

Verified locally: **`npm run build`** succeeds (production bundle).

## Module completion

| Module | Status | Notes |
|--------|--------|--------|
| **Database** | Complete (contract v2.1) | Docs, indexes, seeds, Docker Mongo — see `database/` |
| **Frontend** | Complete for Phase 3 (mock-driven) | Full UI; calls real API only when `VITE_USE_MOCKS=false` |
| **AI engine** | Feature-complete service | FastAPI + pytest in repo; needs `pip install -r requirements.txt` |
| **Backend** | In progress | Spring Boot + 8 Mongo models/repos + `GET /api/v1/health` only — **no JWT/CRUD yet** |
| **Full integration** | Partial | Compose runs Mongo + backend + AI + frontend. UI image is still mock mode; REST CRUD is not implemented |
| **DevOps / deploy** | In repo | `docker compose`, `Jenkinsfile`, GitHub Actions `CI/CD`. Kubernetes and Prometheus are still only described in `docs/ci-cd-pipeline.md` |

## Development plan phases (high level)

| Phase | Status |
|-------|--------|
| 1–2 Planning & DB design | Done |
| 3 Frontend | Done (mock mode) |
| 4 Backend APIs | **Partial** (health + persistence layer) |
| 5 AI engine | Done |
| 6 Integration | **Not done** |
| 7–8 Test & deploy | **Partial** — CI/CD stages and Docker Compose are in the repo; cluster deploy is not |

## Known contract gaps (backend code vs `database/docs/DATA-MODEL.md` v2.1)

To be fixed in backend implementation (documented here so docs stay truthful):

| Contract | Current backend model | Action |
|----------|----------------------|--------|
| `users.role` + `users.plan` | Single `role` default `"Personal Plan"` | Split auth `role` vs product `plan` |
| `transactions.notes` | `description` | Rename or map at DTO |
| `subscriptions.nextRenewalDate` | `nextRenewal` | Align field name |
| `budgets.spent`, `periodKey` | Missing on `BudgetDocument` | Add fields + spent recompute service |

See `database/docs/INTEGRATION-CONTRACTS.md` for canonical mappings.

## What to say in a demo / viva

> FinWise AI is a **working UI prototype** with a **real AI microservice** and a **defined MongoDB contract**. The **Spring backend** has domain models and health check; **REST auth and CRUD** and **full stack wiring** are the remaining integration work before DevOps deployment.
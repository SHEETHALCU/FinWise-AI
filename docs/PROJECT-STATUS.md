# FinWise AI – project status (as of repo on `main`)

Honest snapshot for demos, reports, and DevOps handoff. **Not** a claim of full production integration.

## Run the website (fastest demo — no backend required)

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:3000 · **Mock mode is on by default** (`VITE_USE_MOCKS=true` in `frontend/.env.example`).

Optional live stack later:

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
| **Full integration** | Not done | No all-in-one compose (FE+BE+AI+mongo); no E2E smoke on live APIs |
| **DevOps / deploy** | Planned next | Jenkins/K8s described in `docs/ci-cd-pipeline.md` — not implemented in repo |

## Development plan phases (high level)

| Phase | Status |
|-------|--------|
| 1–2 Planning & DB design | Done |
| 3 Frontend | Done (mock mode) |
| 4 Backend APIs | **Partial** (health + persistence layer) |
| 5 AI engine | Done |
| 6 Integration | **Not done** |
| 7–8 Test & deploy | **Partial** / not done |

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
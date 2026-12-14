# FinWise AI – Integration Guide

Use this guide when working on **separate feature branches** and merging into a single application. It does not change the phase plan in [development-plan.md](./development-plan.md).

---

## 1. Recommended merge order

Integrate in dependency order to reduce blocking:

```mermaid
flowchart TD
  DB[database: models + indexes]
  BE[backend: auth + CRUD APIs]
  AI[ai-engine: analyze + assistant]
  FE[frontend: UI wired to APIs]

  DB --> BE
  BE --> AI
  BE --> FE
  AI --> FE
```

| Step | Branch | What “done” means |
|------|--------|-------------------|
| 1 | `feature/database` | **Merged to `main`:** DATA-MODEL v2.1, indexes, seeds, Docker Mongo (`docker/setup-mongo.ps1`) |
| 2 | `feature/backend` | **On `main`:** health + Mongo models/repos. **Still needed:** JWT auth + REST CRUD + AI proxy per `database/docs/INTEGRATION-CONTRACTS.md` |
| 3 | `feature/ai-engine` | `POST /v1/subscriptions/analyze` and `POST /v1/assistant/chat` with sample payloads |
| 4 | `feature/frontend` | **On `main`:** UI complete; **default mock mode** (`VITE_USE_MOCKS=true`). Set `VITE_USE_MOCKS=false` when backend CRUD/auth is ready. |

Parallel work is still allowed: use **contract mocks** (OpenAPI examples) until the real service is merged.

---

## 2. Local integration (Docker Compose)

Target compose services:

| Service | Image / build context | Port |
|---------|------------------------|------|
| `mongo` | Official MongoDB 7 | 27017 |
| `backend` | `./backend` | 4000 |
| `ai-engine` | `./ai-engine` | 8000 |
| `frontend` | `./frontend` | 3000 |

Member 4 owns `docker/docker-compose.yml` (Mongo first; full stack later). Local Mongo setup: [docker/README.md](../docker/README.md) / `.\docker\setup-mongo.ps1`. Each module still documents standalone run instructions in its README.

---

## 3. Environment variables (shared contract)

Document names in root `.env.example` (no real values). Suggested keys:

```bash
# Database (MongoDB)
MONGODB_URI=mongodb://localhost:27017/finwise

# Backend
BACKEND_PORT=4000
JWT_SECRET=
AI_ENGINE_BASE_URL=http://ai-engine:8000
AI_ENGINE_API_KEY=

# AI Engine
AI_PORT=8000
LLM_API_KEY=

# Frontend
VITE_API_BASE_URL=http://localhost:4000/api/v1
```

---

## 4. API contracts (starter endpoints)

Backend and frontend should align on these first; extend with OpenAPI files in `backend/docs/openapi.yaml` and `ai-engine/docs/openapi.yaml`.

### Backend – health

- `GET /api/v1/health` → `{ "status": "ok", "db": "ok" | "error" }`

### Backend – auth (minimal)

- `POST /api/v1/auth/register` – body: email, password, name
- `POST /api/v1/auth/login` – returns access token

### Backend – transactions

- `GET /api/v1/transactions`
- `POST /api/v1/transactions`
- `POST /api/v1/transactions/import` – optional CSV

### Backend – subscriptions

- `GET /api/v1/subscriptions`
- `POST /api/v1/subscriptions/refresh` – triggers AI analysis job

### Backend – assistant

- `POST /api/v1/assistant/messages` – body: `{ "message": "string" }`
- `GET /api/v1/assistant/sessions/:id/messages`

### AI engine

- `POST /v1/subscriptions/analyze` – body: `{ "userId", "transactions": [...] }`
- `POST /v1/assistant/chat` – body: `{ "userId", "message", "context": {...} }`

Payload field names are tentative until OpenAPI is checked in; **changing them requires updating both producer and consumer in the same PR or a documented version bump**.

---

## 5. Pull request checklist (integration)

Every PR toward `main` should include:

- [ ] Module README updated (setup, test command).
- [ ] No secrets in diff.
- [ ] If API changed: OpenAPI or changelog note in PR description.
- [ ] If data model changed: update backend models and `database/` docs/indexes.
- [ ] Peer review from at least one member outside your primary module.

**PR title examples:** `backend: add transaction CRUD`, `frontend: dashboard subscription list`, `ai-engine: recurrence detection v1`.

---

## 6. Technology alignment

**Agreed backend (only):** Java 21 + Spring Boot 4.2 + Spring Data MongoDB + Maven.

Implement models from:

- [database/docs/DATA-MODEL.md](../database/docs/DATA-MODEL.md)
- [database/docs/SPRING-DATA-MONGODB.md](../database/docs/SPRING-DATA-MONGODB.md)
- [database/docs/INTEGRATION-CONTRACTS.md](../database/docs/INTEGRATION-CONTRACTS.md)

Stack decision: [technology-alignment.md](./technology-alignment.md) (closed — Spring Boot is the sole API implementation).

---

## 7. Testing responsibilities

| Test type | Owner | When |
|-----------|-------|------|
| Unit (module) | Each member | Every PR |
| API (backend) | Member 2 | Before merging backend features |
| AI accuracy smoke | Member 3 | Sample fixture transactions in repo |
| Integration e2e | Member 4 | After compose stack exists; gate before release |

---

## 8. Communication

- Use GitHub Issues for cross-module blockers (label: `integration`, `api-contract`, `schema`).
- Agree on breaking API changes in an issue **before** implementation.

---

**See also:** [project-architecture.md](./project-architecture.md) | [task-allocation.md](./task-allocation.md)
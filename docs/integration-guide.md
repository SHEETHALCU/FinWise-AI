# FinWise AI – Integration Guide

Use this guide when working on **separate feature branches** and merging into a single application. It does not change the phase plan in [development-plan.md](./development-plan.md).

---

## 1. Recommended merge order

Integrate in dependency order to reduce blocking:

```mermaid
flowchart TD
  DB[database: schema + migrations]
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
| 1 | `feature/database` | Migrations apply cleanly; ER diagram in `database/README.md`; connection env vars documented |
| 2 | `feature/backend` | Auth + core REST for transactions, subscriptions (CRUD), health check `GET /api/v1/health` |
| 3 | `feature/ai-engine` | `POST /v1/subscriptions/analyze` and `POST /v1/assistant/chat` with sample payloads |
| 4 | `feature/frontend` | All screens call real APIs; mock mode behind `VITE_USE_MOCKS=false` (or equivalent) |

Parallel work is still allowed: use **contract mocks** (OpenAPI examples) until the real service is merged.

---

## 2. Local integration (Docker Compose)

Target compose services:

| Service | Image / build context | Port |
|---------|------------------------|------|
| `mysql` | Official MySQL 8 | 3306 |
| `backend` | `./backend` | 4000 |
| `ai-engine` | `./ai-engine` | 8000 |
| `frontend` | `./frontend` | 3000 |

Member 4 typically adds the root `docker/docker-compose.yml`. Until then, each member documents standalone run instructions in their module `README.md`.

---

## 3. Environment variables (shared contract)

Document names in root `.env.example` (no real values). Suggested keys:

```bash
# Database
MYSQL_HOST=
MYSQL_PORT=3306
MYSQL_DATABASE=finwise
MYSQL_USER=
MYSQL_PASSWORD=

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
- [ ] If schema changed: new migration file in `database/migrations/`.
- [ ] Peer review from at least one member outside your primary module.

**PR title examples:** `backend: add transaction CRUD`, `frontend: dashboard subscription list`, `ai-engine: recurrence detection v1`.

---

## 6. Resolving stack overlap

| Topic | Team assignment | Notes |
|-------|-----------------|-------|
| Backend runtime | Node.js + Express | Primary implementation per `task-allocation.md` |
| CI build (Java/Maven) | Mentioned in legacy pipeline notes | Use npm for Node backend in CI; see [ci-cd-pipeline.md](./ci-cd-pipeline.md) |

Do not fork the backend into two frameworks; one Express service is the integration point.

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
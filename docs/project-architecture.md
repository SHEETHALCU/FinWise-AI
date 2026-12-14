# FinWise AI – Project Architecture

This document describes the **system architecture**, **module boundaries**, **proposed repository layout**, **integration contracts**, and **CI/CD target pipeline** for FinWise AI. It is meant for contributors who work on separate modules and merge into a single product.

**Related documents (do not replace the development plan):**

| Document | Purpose |
|----------|---------|
| [development-plan.md](./development-plan.md) | Phases, deliverables, team workflow |
| [task-allocation.md](./task-allocation.md) | Per-member modules and technologies |
| [integration-guide.md](./integration-guide.md) | How to wire modules together and merge safely |
| [ci-cd-pipeline.md](./ci-cd-pipeline.md) | Jenkins/Docker/Kubernetes pipeline (step-by-step) |
| [technology-alignment.md](./technology-alignment.md) | Canonical stack (Spring Boot + Spring Data MongoDB) |
| [../Contribution.md](../Contribution.md) | Branching, PRs, security |

**Implementation stack** (Member tasks in `task-allocation.md`; CI mapping in `technology-alignment.md`):

| Layer | Technology | Owner |
|-------|------------|--------|
| Frontend | React.js, HTML, CSS, JavaScript | Member 1 |
| Backend API | **Java 21, Spring Boot 4.2, Spring Data MongoDB, Maven, REST** (sole backend) | Member 2 |
| AI / ML services | Python, FastAPI, Pandas, NumPy, Scikit-learn, LLM APIs | Member 3 |
| Database | MongoDB | Member 4 |
| Version control | Git, GitHub | All |

---

## 1. System context

FinWise AI is a personal finance platform with two major capabilities:

1. **Subscription intelligence** – detect recurring charges, duplicates, forgotten subscriptions, renewals.
2. **AI financial assistant** – spending analysis, budgeting, goals, debts, educational chat.

```mermaid
flowchart LR
  User([User])
  FE[React Frontend]
  BE[Spring Boot API]
  DB[(MongoDB)]
  AI[Python AI Engine]

  User --> FE
  FE --> BE
  BE --> DB
  BE --> AI
  AI --> BE
```

Users interact only with the frontend. The backend owns authentication, business rules, and orchestration. The AI engine is a **separate service** called by the backend (not directly by the browser in production).

---

## 2. Logical architecture (modules)

### 2.1 Frontend (Member 1)

**Responsibility:** UI/UX, client-side state, calling backend REST APIs, charts and dashboards.

**Major feature areas:**

- Auth screens (register, login, session handling via tokens/cookies as defined by backend).
- Dashboard (summary KPIs, charts).
- Subscriptions (list, alerts, renewal calendar).
- Income & expenses (CRUD, categories).
- Budgets, debts, financial goals.
- AI assistant chat UI (messages proxied through backend).

**Constraints:**

- No direct database access.
- No embedding of AI API keys in the client; all AI calls go through `backend → ai-engine`.

### 2.2 Backend (Member 2)

**Responsibility:** REST API, authN/authZ, validation, aggregation, integration with DB and AI engine.

**Suggested service boundaries inside the backend:**

| Domain module | Typical routes (prefix) | Notes |
|---------------|-------------------------|--------|
| Auth | `/api/v1/auth/*` | Register, login, refresh, password reset |
| Users & profile | `/api/v1/users/*` | Profile, preferences |
| Transactions | `/api/v1/transactions/*` | Income/expense CRUD, import hooks |
| Subscriptions | `/api/v1/subscriptions/*` | User-visible subscription records + sync from AI |
| Budgets | `/api/v1/budgets/*` | Limits, periods |
| Debts & goals | `/api/v1/debts/*`, `/api/v1/goals/*` | |
| Insights | `/api/v1/insights/*` | Cached summaries from AI |
| Assistant | `/api/v1/assistant/*` | Chat turns; backend forwards to AI service |

**Cross-cutting:** input validation, structured errors, logging, rate limiting for AI routes, correlation IDs for tracing.

### 2.3 AI engine (Member 3)

**Responsibility:** Batch and online analytics, subscription pattern detection, recommendations, optional LLM chat.

**Suggested internal modules:**

- **Ingestion adapter** – accepts normalized transaction payloads from backend.
- **Subscription intelligence** – recurrence detection, duplicate clustering, “forgotten” heuristics.
- **Spending analytics** – categorization, trends.
- **Recommendation engine** – budget suggestions, goal progress narratives.
- **Assistant** – prompt assembly + LLM call (keys only on server side).

Expose a **FastAPI** HTTP API (versioned, e.g. `/v1/...`). Backend is the only intended caller.

### 2.4 Database & integration (Member 4)

**Responsibility:** Data model design, indexes, seed data, connection config, integration testing, release coordination.

**Core entity groups** (conceptual ERD):

```mermaid
erDiagram
  USER ||--o{ TRANSACTION : has
  USER ||--o{ SUBSCRIPTION : has
  USER ||--o{ BUDGET : has
  USER ||--o{ DEBT : has
  USER ||--o{ FINANCIAL_GOAL : has
  USER ||--o{ ASSISTANT_SESSION : has
  SUBSCRIPTION }o--|| TRANSACTION : "detected_from"
```

Collection/model definitions are coordinated in `database/` and implemented in the backend (`@Document` + Spring Data MongoDB). Member 4 documents `MONGODB_URI` and index strategy.

---

## 3. Data flows

### 3.1 Subscription detection (async-friendly)

```mermaid
sequenceDiagram
  participant FE as Frontend
  participant BE as Backend
  participant AI as AI Engine
  participant DB as MongoDB

  FE->>BE: POST /api/v1/transactions
  BE->>DB: Persist transactions
  BE->>AI: POST /v1/subscriptions/analyze
  AI-->>BE: Detected subscriptions + confidence
  BE->>DB: Upsert subscription records
  BE-->>FE: 202 Accepted / poll or webhook pattern
  FE->>BE: GET /api/v1/subscriptions
  BE->>DB: Query
  BE-->>FE: Subscription list
```

Teams may start with **synchronous** analyze calls for simplicity; move to job queue later without changing frontend contracts.

### 3.2 AI assistant chat

```mermaid
sequenceDiagram
  participant FE as Frontend
  participant BE as Backend
  participant AI as AI Engine
  participant DB as MongoDB

  FE->>BE: POST /api/v1/assistant/messages
  BE->>DB: Load user financial context (aggregates only)
  BE->>AI: POST /v1/assistant/chat
  AI-->>BE: Reply + optional structured insights
  BE->>DB: Store message history
  BE-->>FE: Assistant reply
```

---

## 4. Proposed repository layout

The repo uses a **monorepo** (some modules may still be docs-only while others ship code). Layout for full integration:

```text
FinWise-AI/
├── README.md
├── docs/                          # Planning & architecture (this folder)
├── frontend/                      # Member 1 – React app
│   ├── package.json
│   ├── src/
│   └── README.md                  # Local setup, env vars, scripts
├── backend/                       # Member 2 – Spring Boot API
│   ├── pom.xml
│   ├── src/main/java/
│   └── README.md
├── ai-engine/                     # Member 3 – FastAPI
│   ├── pyproject.toml or requirements.txt
│   ├── app/
│   └── README.md
├── database/                      # Member 4 – models docs, indexes, seeds
│   ├── docs/                      # DATA-MODEL, GETTING-STARTED, integration notes
│   ├── schemas/
│   ├── indexes/
│   ├── seeds/
│   └── README.md
├── docker/                        # Dockerfiles & compose (integration)
│   ├── docker-compose.yml
│   └── README.md
├── .github/
│   └── workflows/                 # GitHub Actions (optional complement to Jenkins)
└── .env.example                   # Documented variable names only (no secrets)
```

**Branch mapping** (from `Contribution.md`):

| Branch | Module |
|--------|--------|
| `feature/frontend` | `frontend/` |
| `feature/backend` | `backend/` |
| `feature/ai-engine` | `ai-engine/` |
| `feature/database` | `database/` + integration |

`main` stays deployable: only merge through reviewed PRs after smoke checks.

---

## 5. Integration contracts (summary)

Full request/response shapes and merge order live in [integration-guide.md](./integration-guide.md). Minimum agreements:

| Contract | Owner | Consumers |
|----------|-------|-----------|
| OpenAPI / Swagger for REST | Backend | Frontend, QA |
| OpenAPI for AI service | AI engine | Backend |
| Model/collection spec + indexes + ER diagram | Database | Backend |
| Shared `.env.example` | Integration (Member 4) | All |

**API versioning:** prefix all public HTTP APIs with `/api/v1` (backend) and `/v1` (AI engine).

**Authentication:** Backend issues JWT or session cookies; frontend stores per backend spec. AI engine trusts **service-to-service** auth (API key or mTLS in production) configured via environment variables.

**CORS:** Backend allows frontend origin only in each environment.

---

## 6. Environments

| Environment | Purpose |
|-------------|---------|
| `local` | Docker Compose or hybrid (each dev runs own module) |
| `staging` | Integrated preview before `main` |
| `production` | User-facing deployment |

Each module README should document:

- Required env vars (names only in repo; values in secret store).
- Ports defaults, e.g. frontend `3000`, backend `4000`, AI `8000`, MongoDB `27017`.

---

## 7. CI/CD (target)

Step-by-step Jenkins → Docker → Kubernetes flow is documented in [ci-cd-pipeline.md](./ci-cd-pipeline.md). At a high level:

1. **Source** – Push to GitHub (`main` or PR branches).
2. **CI** – Per module: frontend **npm**; backend **Maven (`./mvnw`)**; AI **pytest**; then optional Docker build.
3. **CD** – Push images to registry; deploy to Kubernetes; monitor with Prometheus/Grafana.

GitHub Actions in `.github/workflows/` run on every PR until Jenkins is wired. Backend CI is **Java 21 + Maven only** (never npm in `backend/`). See [ci-cd-pipeline.md](./ci-cd-pipeline.md) and [technology-alignment.md](./technology-alignment.md).

---

## 8. Security and compliance (architecture-level)

- Secrets never committed; use `.env` locally and CI/CD secret stores in deployment.
- Financial data: encrypt in transit (TLS), restrict DB access to backend.
- AI: minimize PII sent to external LLMs; log redaction policies in backend.
- Role-based access: users see only their own data (enforce in backend queries).

---

## 9. Definition of “integrated” for merge to `main`

Before treating the website as fully functional on `main`:

1. All four module directories present with README and run scripts.
2. `docker-compose up` (or documented equivalent) starts FE + BE + AI + MongoDB.
3. Smoke test: register → add transaction → trigger analysis → view subscription → one assistant message.
4. CI workflow green on PR.
5. Integration tests owned by Member 4 pass in CI.

**Current state (see [PROJECT-STATUS.md](./PROJECT-STATUS.md)):** Items 1 and 4 are largely met; **demo UI runs in mock mode**; items 2–3 and 5 await backend REST + full compose (DevOps next).

---

## 10. Document history

| Version | Description |
|---------|-------------|
| 1.0 | Full architecture aligned with development plan and task allocation; CI/CD cross-linked |

**Project:** FinWise AI  
**Team size:** 4  
**Domain:** FinTech | Artificial Intelligence
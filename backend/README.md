# FinWise AI – Backend (Member 2)

**Stack:** Java 21, Spring Boot 4.2.0, Maven, Spring Web MVC, Spring Data MongoDB, Spring Security (JWT + BCrypt), JUnit 5 & Mockito  
**Branch:** `feature/backend`  
**Default Port:** `4000` (API prefix: `/api/v1`)

## Purpose

Stateless REST API gateway and business layer for FinWise AI: user authentication and authorization, financial domain CRUD and aggregation in MongoDB, and server-side orchestration of the Python FastAPI AI Engine.

## Before you start

1. Read [docs/project-architecture.md](../docs/project-architecture.md) (§2.2).
2. Read [docs/integration-guide.md](../docs/integration-guide.md) and inspect [ai-engine/app/schemas.py](../ai-engine/app/schemas.py) for exact AI service contracts.
3. Implement `@Document` models per [database/docs/DATA-MODEL.md](../database/docs/DATA-MODEL.md) and [database/docs/SPRING-DATA-MONGODB.md](../database/docs/SPRING-DATA-MONGODB.md) (collection names, indexes, field types).

## Prerequisites

- **Java 21** JDK (with `JAVA_HOME` configured)
- **MongoDB** running locally (`mongodb://localhost:27017/finwise`) or accessible via `MONGODB_URI`
- **Maven Wrapper** (`mvnw` / `mvnw.cmd` included once bootstrapped; global `mvn` optional)

## Setup & Run (once `pom.xml` exists)

```bash
cd backend
cp ../.env.example ../.env
# Linux / macOS / Git Bash:
./mvnw spring-boot:run
```

On Windows PowerShell:

```powershell
cd backend
Copy-Item ..\.env.example ..\.env
.\mvnw.cmd spring-boot:run
```

## Run Tests

```powershell
# Windows PowerShell
.\mvnw.cmd test
```

```bash
# Linux / macOS / Git Bash
./mvnw test
```

## Environment Variables

Configured in root `.env` (see [.env.example](../.env.example), never commit `.env`):

- `BACKEND_PORT` (default `4000`)
- `MONGODB_URI` (e.g. `mongodb://localhost:27017/finwise`)
- `JWT_SECRET`
- `AI_ENGINE_BASE_URL` (e.g. `http://localhost:8000`)
- `AI_ENGINE_API_KEY`

## Deliverable checklist

- [x] Maven + Spring Boot 4.2.0 (`Java 21`) project bootstrap (CI: `./mvnw verify` when `pom.xml` changes)
- [x] `GET /api/v1/health` (app + MongoDB connectivity check — requires Mongo at `MONGODB_URI`)
- [x] Spring Data MongoDB `@Document` models + repositories (all eight collections — align field names with [DATA-MODEL](../database/docs/DATA-MODEL.md); gaps in [PROJECT-STATUS](../docs/PROJECT-STATUS.md))
- [ ] Spring Security + JWT authentication + BCrypt password hashing (`/api/v1/auth/*`, `/api/v1/users/*`)
- [ ] Transactions CRUD & CSV import (`/api/v1/transactions/*`)
- [ ] Subscriptions & AI detection integration (`/api/v1/subscriptions/*`)
- [ ] Budgets, debts, goals & spending insights (`/api/v1/budgets/*`, `/api/v1/debts/*`, `/api/v1/goals/*`, `/api/v1/insights/*`)
- [ ] AI Assistant chat & session history (`/api/v1/assistant/*`)
- [x] Unit & MVC tests (health, exceptions); Mongo integration test runs when localhost:27017 is up
- [ ] OpenAPI spec in `backend/docs/openapi.yaml` when routes stabilize
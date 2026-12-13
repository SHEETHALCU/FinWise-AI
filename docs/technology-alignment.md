# FinWise AI – Technology Alignment

**Status:** Agreed and closed. This is the single implementation stack for FinWise AI.

---

## 1. Canonical stack (decided)

| Layer | Technology | Owner |
|-------|------------|--------|
| Frontend | React (Vite), JavaScript | Member 1 |
| **Backend API** | **Java 21, Spring Boot 4.2, Maven, Spring Data MongoDB, Spring Security (JWT)** | Member 2 |
| AI engine | Python, FastAPI | Member 3 |
| Database | **MongoDB** (documents + indexes; contract in `database/`) | Member 4 |
| CI / deploy | GitHub Actions / Jenkins → **Maven** (backend) · npm (frontend) · pytest (AI) → Docker → Kubernetes | Member 4 + team |

There is **no alternate backend**. The API is implemented only as **Java 21 + Spring Boot 4.2 + Spring Data MongoDB**.

Frontend and browser clients call the Spring Boot API only. The AI engine is called by the backend only.

---

## 2. Database ↔ backend (Spring)

| Topic | Location |
|-------|----------|
| Collection & field contract (v2.1) | [database/docs/DATA-MODEL.md](../database/docs/DATA-MODEL.md) |
| Spring `@Document` / Decimal128 / ObjectId | [database/docs/SPRING-DATA-MONGODB.md](../database/docs/SPRING-DATA-MONGODB.md) |
| Frontend + AI field mappings | [database/docs/INTEGRATION-CONTRACTS.md](../database/docs/INTEGRATION-CONTRACTS.md) |
| Sign-off checklist | [database/docs/INTEGRATION-SIGNOFF.md](../database/docs/INTEGRATION-SIGNOFF.md) |

Connection: `MONGODB_URI` in [.env.example](../.env.example).

---

## 3. CI / build commands

| Module | Commands |
|--------|----------|
| Frontend (`frontend/`) | `npm ci`, `npm test`, `npm run build` |
| **Backend (`backend/`)** | **`./mvnw test`**, **`./mvnw package`** / **`./mvnw verify`** |
| AI engine (`ai-engine/`) | `pip install -r requirements.txt`, `pytest` |

Backend CI must use **Maven** (see `.github/workflows/ci.yml`). Do not use npm in `backend/`.

---

## 4. Local tooling by member

| Member | Install |
|--------|---------|
| 1 (frontend) | Node.js LTS, npm |
| 2 (backend) | **Java 21 JDK**, Maven wrapper (`mvnw`) in `backend/` |
| 3 (AI) | Python 3.11+, pip |
| 4 (database) | MongoDB Community / Docker, Compass optional |

---

**See also:** [project-architecture.md](./project-architecture.md) · [ci-cd-pipeline.md](./ci-cd-pipeline.md) · [backend/README.md](../backend/README.md)

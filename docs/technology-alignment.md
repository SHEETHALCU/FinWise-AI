# FinWise AI – Technology Alignment

This note records the **agreed implementation stack** for FinWise AI (aligned with `feature/backend` / backend README and CI pipeline docs).

---

## 1. Canonical stack (team implementation)

| Layer | Technology | Owner |
|-------|------------|--------|
| Frontend | React (Vite), JavaScript | Member 1 |
| **Backend API** | **Java 21, Spring Boot 4.2, Maven, Spring Data MongoDB, Spring Security (JWT)** | Member 2 |
| AI engine | Python, FastAPI | Member 3 |
| Database | **MongoDB** (documents + indexes; spec in `database/`) | Member 4 |
| CI / deployment topology | Jenkins or GitHub Actions → Maven/`mvn test` → Docker → Kubernetes → Prometheus/Grafana | Member 4 + team |

**REST contracts** in [integration-guide.md](./integration-guide.md) are framework-agnostic. Frontend and AI call the backend only.

---

## 2. Database ↔ backend

| Topic | Location |
|-------|----------|
| Collection & field spec | [database/docs/DATA-MODEL.md](../database/docs/DATA-MODEL.md) |
| Spring `@Document` mapping | [database/docs/SPRING-DATA-MONGODB.md](../database/docs/SPRING-DATA-MONGODB.md) |
| AI ↔ MongoDB mapping | [database/docs/BACKEND-INTEGRATION.md](../database/docs/BACKEND-INTEGRATION.md) |

Connection: `MONGODB_URI` in [.env.example](../.env.example).

---

## 3. CI / build

| Module | Build / test |
|--------|----------------|
| Frontend | `npm ci`, `npm test`, `npm run build` |
| Backend | `./mvnw test`, `./mvnw package` |
| AI engine | `pip install -r requirements.txt`, `pytest` |

---

## 4. Backend stack rule (non-negotiable)

| Correct | Incorrect (do not document or implement) |
|---------|------------------------------------------|
| **Java 21 + Spring Boot 4.2 + Spring Data MongoDB + Maven** | Node.js / Express / Mongoose for the API |
| CI: `./mvnw test` / `./mvnw package` in `backend/` | CI: `npm ci` / `npm test` in `backend/` |

Node.js/npm is **only** for the **React frontend**. Any leftover Node/Express/Mongoose wording for the backend is obsolete and must be treated as an error.

See [backend/README.md](../backend/README.md).

---

## 5. Local tooling by member

| Member | Install |
|--------|---------|
| 1 (frontend) | Node.js LTS, npm |
| 2 (backend) | **Java 21 JDK**, Maven wrapper (`mvnw`) in `backend/` |
| 3 (AI) | Python 3.11+, pip |
| 4 (database) | MongoDB, Compass, Docker (integration) |

---

**See also:** [project-architecture.md](./project-architecture.md) | [ci-cd-pipeline.md](./ci-cd-pipeline.md)
# FinWise AI – Technology Alignment

This note resolves **conflicting stack descriptions** in the repo so contributors can work independently without contradicting existing team documents.

**Do not edit** [development-plan.md](./development-plan.md) phasing or member roles in [task-allocation.md](./task-allocation.md) as part of architecture work. Those files define **who** builds **what**. This file defines **how to implement and build** without conflict.

---

## 1. Sources in this repository

| Source | Backend | Frontend | AI | Database | CI / build |
|--------|---------|----------|-----|----------|------------|
| [task-allocation.md](./task-allocation.md) | **Node.js, Express** | React | Python, FastAPI | MongoDB | (not specified) |
| Original [project-architecture.md](./project-architecture.md) pipeline text (see [ci-cd-pipeline.md](./ci-cd-pipeline.md) §1) | **Spring Boot (Java)** | React | Python ML | (not specified) | Jenkins, **Maven**, JUnit, Pytest, Docker, K8s, Prometheus, Grafana |

Phase 1 of the development plan asks the team to finalize the stack; these two descriptions are **not yet fully aligned**.

---

## 2. Agreed approach for implementation (this repo)

Use the following unless the whole team updates `task-allocation.md` in a dedicated PR:

| Layer | Use for coding & folder layout | Rationale |
|-------|----------------------------------|-----------|
| Frontend | React (Member 1) | Same in all docs |
| **Backend API** | **Node.js + Express** (Member 2) | Official per `task-allocation.md` |
| AI engine | Python + FastAPI (Member 3) | Same in all docs |
| Database | MongoDB (Member 4) | Document database; models in backend + docs in `database/` |

**REST contracts** in [integration-guide.md](./integration-guide.md) are backend-agnostic. Frontend and AI do not depend on Spring vs Node.

---

## 3. Agreed approach for CI/CD (Jenkins + GitHub Actions)

Keep the **deployment topology** from the original pipeline (Jenkins → tests → Docker → registry → Kubernetes → Prometheus/Grafana).

Replace **Java-only build steps** with module-aware steps:

| Module | Build / test (when implemented) | Replaces (original pipeline) |
|--------|----------------------------------|------------------------------|
| Frontend | `npm ci` / `npm test` / `npm run build` | (React unchanged) |
| Backend | `npm ci` / `npm test` | **Maven + Spring Boot JAR** |
| AI engine | `pip install -r requirements.txt` / `pytest` | Pytest (unchanged) |

If the team later standardizes on **Spring Boot** for Member 2, revert the backend row to Maven/JUnit, change `backend/` to a Java layout, and update `task-allocation.md` in a team-approved PR—do not maintain two backends.

---

## 4. What each member should install locally

| Member | Primary tooling |
|--------|-----------------|
| 1 | Node.js LTS, npm |
| 2 | Node.js LTS, npm, Express |
| 3 | Python 3.11+, pip, FastAPI, pytest |
| 4 | MongoDB 7+ (local or Docker), Docker Desktop (for integration), Git |

Jenkins, Kubernetes, Prometheus, and Grafana are **deployment-phase** tools (development plan Phase 8); local work can use Docker Compose first.

---

## 5. Open team decision (track in a GitHub Issue)

Create an issue titled **"Confirm backend stack: Express vs Spring Boot"** and close it with one outcome:

- **A (default here):** Express only; CI uses npm; original Maven steps are historical reference.
- **B:** Spring Boot only; revise Member 2 section in `task-allocation.md` and backend folder layout.

Until that issue is closed, follow **§2** and **§3** in this document.

---

**See also:** [project-architecture.md](./project-architecture.md) | [ci-cd-pipeline.md](./ci-cd-pipeline.md)
# FinWise AI – Documentation Index

Start here if you are joining the project or working on a single module.

| Read first | Document |
|------------|----------|
| Product context | [../README.md](../README.md), [../Problem statement.md](../Problem%20statement.md) |
| Phases & deliverables | [development-plan.md](./development-plan.md) |
| Who builds what | [task-allocation.md](./task-allocation.md) |
| **System design & repo layout** | [project-architecture.md](./project-architecture.md) |
| Technology stack (Spring Boot + MongoDB) | [technology-alignment.md](./technology-alignment.md) |
| **Run demo & completion status** | [PROJECT-STATUS.md](./PROJECT-STATUS.md) |
| Merging modules | [integration-guide.md](./integration-guide.md) |
| Jenkins / Docker / K8s | [ci-cd-pipeline.md](./ci-cd-pipeline.md) |
| Git workflow | [../Contribution.md](../Contribution.md) |

## Quick paths by role

- **Member 1 (Frontend):** architecture §2.1 → integration guide §4 → set `VITE_API_BASE_URL`.
- **Member 2 (Backend):** architecture §2.2 → [database/docs/SPRING-DATA-MONGODB.md](../database/docs/SPRING-DATA-MONGODB.md) → OpenAPI in `backend/docs/`.
- **Member 3 (AI):** architecture §2.3 → FastAPI routes in §integration guide §4.
- **Member 4 (DB / integration):** architecture §2.4 → compose stack → CI/CD pipeline doc.

## Status

Implementation directories (`frontend/`, `backend/`, `ai-engine/`, `database/`) will appear as feature branches land. Architecture and integration docs are stable references for parallel development.
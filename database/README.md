# FinWise AI – Database & Integration (Member 4)

**Stack:** MongoDB  
**Branch:** `feature/database`

## Purpose

Data model design, collection indexes, seed data, Docker Compose integration, integration testing, CI/CD coordination.

## Before you start

1. [docs/project-architecture.md](../docs/project-architecture.md) (§2.4)
2. [docs/ci-cd-pipeline.md](../docs/ci-cd-pipeline.md)
3. [docs/integration-guide.md](../docs/integration-guide.md)

## Layout

Document models and optional migration/seed scripts:

```text
database/
├── schemas/          # JSON Schema docs or shared model descriptions (optional)
├── indexes/          # Index definitions (e.g. createIndexes scripts)
├── seeds/            # Optional dev seed data (JSON)
└── README.md
```

Example index script naming:

```text
indexes/users.js
indexes/transactions.js
```

Backend (Member 2) typically owns **Mongoose models** under `backend/src/models/`; keep this folder for team-wide ER diagrams, seeds, and Mongo init used in Docker.

## Deliverable checklist

- [ ] Collection/model diagram linked or embedded here
- [ ] `MONGODB_URI` documented in root `.env.example`
- [ ] Indexes defined for userId + common query fields
- [ ] Root `docker/docker-compose.yml` includes `mongo` when services exist
- [ ] Integration smoke test documented
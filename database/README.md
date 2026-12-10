# FinWise AI – Database & Integration (Member 4)

**Stack:** MySQL, SQL  
**Branch:** `feature/database`

## Purpose

Schema design, migrations, seed data, Docker Compose integration, integration testing, CI/CD coordination.

## Before you start

1. [docs/project-architecture.md](../docs/project-architecture.md) (§2.4)
2. [docs/ci-cd-pipeline.md](../docs/ci-cd-pipeline.md)
3. [docs/integration-guide.md](../docs/integration-guide.md)

## Migrations

Place versioned SQL (or migration tool files) in `migrations/`. Example naming:

```text
migrations/001_initial_schema.sql
migrations/002_subscriptions_indexes.sql
```

## Deliverable checklist

- [ ] ER diagram linked or embedded here
- [ ] Migrations apply on empty database
- [ ] Root `docker/docker-compose.yml` when services exist
- [ ] Integration smoke test documented
# FinWise AI – Database & Integration (Member 4)

**Stack:** MongoDB  
**Git branch:** `feature/database` (see [docs/TEAM-WORKFLOW.md](./docs/TEAM-WORKFLOW.md))

---

## Documentation map

| Read order | File |
|------------|------|
| 1 | [docs/GETTING-STARTED.md](./docs/GETTING-STARTED.md) |
| 2 | [docs/DATA-MODEL.md](./docs/DATA-MODEL.md) — **ER diagram + collections** (share with backend) |
| 3 | [docs/TEAM-WORKFLOW.md](./docs/TEAM-WORKFLOW.md) |
| 4 | [docs/INTEGRATION-SMOKE-TEST.md](./docs/INTEGRATION-SMOKE-TEST.md) |
| 5 | [docs/BACKEND-INTEGRATION.md](./docs/BACKEND-INTEGRATION.md) — MongoDB ↔ AI engine |
| 6 | [docs/SPRING-DATA-MONGODB.md](./docs/SPRING-DATA-MONGODB.md) — `@Document` guide for Member 2 |

## Project docs (repo root)

- [docs/project-architecture.md](../docs/project-architecture.md) (§2.4)
- [docs/integration-guide.md](../docs/integration-guide.md)
- [Contribution.md](../Contribution.md)
- [.env.example](../.env.example) → `MONGODB_URI`

---

## Folder layout

```text
database/
├── README.md
├── docs/
├── schemas/
├── indexes/
└── seeds/
```

---

## Deliverable checklist

- [x] ER diagram + collections (`docs/DATA-MODEL.md`)
- [x] Index script (`indexes/create-indexes.mongodb.js`)
- [x] Sample seeds (`seeds/sample-data.json`, `seeds/seed-finwise.mongodb.js`)
- [x] `MONGODB_URI` in root `.env.example` (on `main`)
- [ ] Team sign-off on field names (especially vs `ai-engine`)
- [ ] Indexes applied locally on database `finwise`
- [ ] `docker/docker-compose.yml` with `mongo` (Phase 6)
- [ ] Smoke test with live backend (Phase 7)

Member 2 implements **Spring Data MongoDB** in `backend/` from `docs/DATA-MODEL.md` + `docs/SPRING-DATA-MONGODB.md`.
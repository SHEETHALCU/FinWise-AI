# FinWise AI – Database & Integration (Member 4)

**Stack:** MongoDB  
**Git branch:** `feature/database` (see [docs/TEAM-WORKFLOW.md](./docs/TEAM-WORKFLOW.md))

---

## Documentation map

| Read order | File |
|------------|------|
| 1 | [docs/GETTING-STARTED.md](./docs/GETTING-STARTED.md) |
| 2 | [docs/DATA-MODEL.md](./docs/DATA-MODEL.md) — **v2.1 collections + behavioral contracts** (share with backend) |
| 3 | [docs/TEAM-WORKFLOW.md](./docs/TEAM-WORKFLOW.md) |
| 4 | [docs/INTEGRATION-SMOKE-TEST.md](./docs/INTEGRATION-SMOKE-TEST.md) |
| 5 | [docs/INTEGRATION-CONTRACTS.md](./docs/INTEGRATION-CONTRACTS.md) — **frontend + AI field mappings (v2.1)** |
| 6 | [docs/INTEGRATION-SIGNOFF.md](./docs/INTEGRATION-SIGNOFF.md) — **backend/AI sign-off checklist** |
| 7 | [docs/BACKEND-INTEGRATION.md](./docs/BACKEND-INTEGRATION.md) — pointer to contracts |
| 8 | [docs/SPRING-DATA-MONGODB.md](./docs/SPRING-DATA-MONGODB.md) — Decimal128, ObjectId, `_class`, indexes |
| 9 | [FINAL-CHECKS.md](./FINAL-CHECKS.md) — Spring/CI/index verification log |

## Project docs (repo root)

- [docs/project-architecture.md](../docs/project-architecture.md) (§2.4)
- [docs/integration-guide.md](../docs/integration-guide.md)
- [Contribution.md](../Contribution.md)
- [.env.example](../.env.example) → `MONGODB_URI`

---

## Status

**Module complete (v2.1)** — see [MODULE-COMPLETE.md](./MODULE-COMPLETE.md). Backend may implement from this contract.

## Folder layout

```text
database/
├── README.md
├── MODULE-COMPLETE.md
├── docs/          # DATA-MODEL, INTEGRATION-CONTRACTS, Spring guide
├── schemas/       # one file per collection
├── indexes/
└── seeds/
```

---

## Deliverable checklist

- [x] Eight collection schemas v2.1 (`docs/DATA-MODEL.md`)
- [x] Integration contracts v2.1 (`docs/INTEGRATION-CONTRACTS.md`)
- [x] Session lifecycle, budget spent rules, email/date/money/AI enum clarity
- [x] Index script (`indexes/create-indexes.mongodb.js`)
- [x] Sample seeds (`seeds/sample-data.json`, `seeds/seed-finwise.mongodb.js`)
- [x] `MONGODB_URI` in root `.env.example` (on `main`)
- [ ] Team sign-off on field names (especially vs `ai-engine`)
- [ ] Indexes applied locally on database `finwise`
- [ ] `docker/docker-compose.yml` with `mongo` (Phase 6)
- [ ] Smoke test with live backend (Phase 7)

Member 2 implements **Spring Data MongoDB** in `backend/` from `docs/DATA-MODEL.md` + `docs/SPRING-DATA-MONGODB.md`.

**Note:** `backend/README.md` is owned by the backend team. This branch links to `database/docs/*` only — avoid conflicting edits in `backend/` when merging PR #5.
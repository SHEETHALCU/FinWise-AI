# FinWise AI – Database & Integration (Member 4)

**Stack:** MongoDB · **Backend implementation:** Java 21 + Spring Boot 4.2 + Spring Data MongoDB  
**Git branch:** `feature/database` · Contract version: **DATA-MODEL v2.1**

---

## For backend developers (start here)

Implement Spring `@Document` models and repositories from these three docs only:

1. [docs/DATA-MODEL.md](./docs/DATA-MODEL.md) — eight collections, fields, BSON types, behaviors  
2. [docs/SPRING-DATA-MONGODB.md](./docs/SPRING-DATA-MONGODB.md) — Decimal128 config, ObjectId ↔ DTO strings, indexes  
3. [docs/INTEGRATION-CONTRACTS.md](./docs/INTEGRATION-CONTRACTS.md) — frontend aliases + AI Engine (`schemas.py`) mappings  

Sign-off packet: [docs/INTEGRATION-SIGNOFF.md](./docs/INTEGRATION-SIGNOFF.md)

The API is implemented only with Spring Boot + Spring Data MongoDB (`@Document` / `MongoRepository`).

---

## Documentation map

| Read order | File |
|------------|------|
| 1 | [docs/GETTING-STARTED.md](./docs/GETTING-STARTED.md) |
| 2 | [docs/DATA-MODEL.md](./docs/DATA-MODEL.md) |
| 3 | [docs/SPRING-DATA-MONGODB.md](./docs/SPRING-DATA-MONGODB.md) |
| 4 | [docs/INTEGRATION-CONTRACTS.md](./docs/INTEGRATION-CONTRACTS.md) |
| 5 | [docs/INTEGRATION-SIGNOFF.md](./docs/INTEGRATION-SIGNOFF.md) |
| 6 | [docs/INTEGRATION-SMOKE-TEST.md](./docs/INTEGRATION-SMOKE-TEST.md) |
| 7 | [docs/TEAM-WORKFLOW.md](./docs/TEAM-WORKFLOW.md) |
| 8 | [FINAL-CHECKS.md](./FINAL-CHECKS.md) |

Repo: [docs/technology-alignment.md](../docs/technology-alignment.md) · [docs/integration-guide.md](../docs/integration-guide.md) · [.env.example](../.env.example) (`MONGODB_URI`)

---

## Apply indexes and seed

```powershell
mongosh "mongodb://localhost:27017/finwise" database/indexes/create-indexes.mongodb.js
mongosh "mongodb://localhost:27017/finwise" database/seeds/seed-finwise.mongodb.js
```

- Money in seed: **Decimal128** via `NumberDecimal`
- Email: unique index `users_email_unique` (store lowercase)
- `sample-data.json` is **reference only** (not importable)

---

## Status

**Module complete (v2.1)** — [MODULE-COMPLETE.md](./MODULE-COMPLETE.md) · eight collections unchanged.

| Item | Status |
|------|--------|
| Schemas + contracts v2.1 | Done |
| Indexes script verified | Done (see FINAL-CHECKS) |
| Seed + Decimal128 verified | Done |
| Member 4 contract verification vs AI | Done (`INTEGRATION-SIGNOFF`) |
| Member 2 / Member 3 PR approval | Pending merge review |

**Note:** Prefer not to edit `backend/README.md` from this branch; link to `database/docs/*` instead.

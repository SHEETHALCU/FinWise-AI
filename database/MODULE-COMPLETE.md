# Database module – complete (v2.1)

Database contract merged on `main`. Backend has models/repos in progress — see [docs/PROJECT-STATUS.md](../docs/PROJECT-STATUS.md) for integration gaps.

## Delivered

| Artifact | Location |
|----------|----------|
| Eight collection schemas | `schemas/*.md` + `docs/DATA-MODEL.md` |
| Indexes | `indexes/create-indexes.mongodb.js` |
| Seed (Decimal128) | `seeds/seed-finwise.mongodb.js` |
| Reference fixture | `seeds/sample-data.json` (not importable) |
| Frontend + AI contracts | `docs/INTEGRATION-CONTRACTS.md` |
| Spring Data guide | `docs/SPRING-DATA-MONGODB.md` |

## Pre-merge checklist (confirmed)

- [x] All user-owned collections include `userId` (`users` is the root)
- [x] Monetary fields are Decimal128 (docs + seed `NumberDecimal`)
- [x] Assistant: new session + continue existing (DATA-MODEL §A)
- [x] Budget `spent` recompute formula; no double-count; refresh does not inflate spent (§B)
- [x] Field names/types align with Spring Boot + AI Engine (`schemas.py`)
- [x] Email trim + lowercase + unique index

## Member 2 next step

Implement `@Document` / repositories from `docs/DATA-MODEL.md` and `docs/SPRING-DATA-MONGODB.md` using `docs/INTEGRATION-CONTRACTS.md` for DTO and AI mapping.
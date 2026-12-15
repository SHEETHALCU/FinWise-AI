# Backend integration – MongoDB and AI engine

Canonical contracts: **[INTEGRATION-CONTRACTS.md](./INTEGRATION-CONTRACTS.md)** (v2.1)  
Schema + behaviors: **[DATA-MODEL.md](./DATA-MODEL.md)** (v2.1)  
Spring notes: **[SPRING-DATA-MONGODB.md](./SPRING-DATA-MONGODB.md)**

Must-implement behaviors before coding entities:

1. Assistant session 1→N messages + create-on-send / explicit create
2. Budget `spent` recompute from expense transactions (no double-count; no subscription refresh side effects)
3. Email trim + lowercase + unique index
4. Financial dates as LocalDate @ UTC midnight; `periodKey` from LocalDate
5. All money as Decimal128
6. Field maps match `ai-engine/app/schemas.py`
7. `users.role` (auth) ≠ `users.plan` (tier); subscription status/cycle enums; ObjectId refs vs `duplicateOf` name string
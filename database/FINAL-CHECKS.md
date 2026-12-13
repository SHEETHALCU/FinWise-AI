# Final checks (PR #5)

## 1. Backend stack (closed)

**Sole backend:** Java 21 + Spring Boot 4.2 + Spring Data MongoDB + Maven (decision closed).

Documented in `docs/technology-alignment.md`, `docs/project-architecture.md`, `docs/integration-guide.md`, `database/README.md`.  
Backend CI: `.github/workflows/ci.yml` → `setup-java` 21 + `./mvnw -B verify`.  
npm applies to the **frontend** module only.

## 2. Indexes (executed)

```text
FinWise indexes (v2.1) applied on database: finwise
```

Includes `users_email_unique` and all v2.1 compounds (transactions, subscriptions, budgets, assistant).

## 3. Seed + Decimal128 (executed)

`seed-finwise.mongodb.js` inserts demo user tree; monetary BSON type **Decimal128**; budget `spent` consistent with expense-only formula.

## 4. Unique email

Index `users_email_unique` on `users.email`; emails stored lowercase.

## 5. Sign-off

[docs/INTEGRATION-SIGNOFF.md](./docs/INTEGRATION-SIGNOFF.md) — Member 4 verified vs `ai-engine/app/schemas.py`.  
Member 2 / Member 3: approve PR #5.

**Contract unchanged:** eight collections; ObjectId / Decimal128 / index strategy retained (v2.1).

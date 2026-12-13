# Final checks (PR #5)

## 1. Spring Boot + Spring Data MongoDB (consistent)

| Location | Backend stack |
|----------|---------------|
| `docs/technology-alignment.md` | Java 21 + Spring Boot 4.2 + Spring Data MongoDB + Maven only |
| `docs/ci-cd-pipeline.md` | Maven for backend; npm **frontend only** |
| `.github/workflows/ci.yml` | `setup-java` 21 + `./mvnw -B test` (not npm) |
| `database/` docs | Spring `@Document` / Spring Data MongoDB |
| `backend/README.md` | Spring Boot 4.2.0 |

**Forbidden for backend:** Node.js, Express, Mongoose, `npm ci` in `backend/`.

## 2. Indexes (executed)

Command:

```text
mongosh "mongodb://localhost:27017/finwise" database/indexes/create-indexes.mongodb.js
```

Result on Docker `mongo:7`:

```text
FinWise indexes (v2.1) applied on database: finwise
```

Expected index names include: `users_email_unique`, `transactions_userId_date`, `transactions_userId_category`, `transactions_userId_category_date`, `subscriptions_userId_status`, `subscriptions_userId_nextRenewalDate`, `subscriptions_userId_duplicateOfId`, `budgets_user_category_periodKey_unique`, `budgets_userId_periodKey`, `debts_userId`, `financial_goals_userId`, `assistant_sessions_userId_updatedAt`, `assistant_messages_userId_sessionId_createdAt`.

## 3. Seed + Decimal128 (executed)

`seed-finwise.mongodb.js` loads demo data; expense `amount` BSON type **Decimal128**; unique email index present.

## 4. Backend + AI sign-off packet

See [docs/INTEGRATION-SIGNOFF.md](./docs/INTEGRATION-SIGNOFF.md) — collection names, ID formats, dates, money, and AI enum mappings verified against `ai-engine/app/schemas.py`.

**Working contract:** DATA-MODEL v2.1 + INTEGRATION-CONTRACTS v2.1 (no schema redesign).
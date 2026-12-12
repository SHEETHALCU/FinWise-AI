# Spring Data MongoDB – implementation guide (Member 2)

Aligns with [backend/README.md](../../backend/README.md) (PR **#9** / `feature/backend`): **Java 21**, **Spring Boot 4.2**, **Spring Data MongoDB**, **`MONGODB_URI`**.

Document shapes are defined in [DATA-MODEL.md](./DATA-MODEL.md). Collection names and field names in MongoDB **must match** that spec.

---

## Connection

Root [.env.example](../../.env.example):

```properties
MONGODB_URI=mongodb://localhost:27017/finwise
```

In Spring Boot `application.properties` or env:

```properties
spring.data.mongodb.uri=${MONGODB_URI}
```

---

## Suggested package layout

```text
backend/src/main/java/.../finwise/
├── FinWiseApplication.java
├── config/SecurityConfig.java
├── document/          # @Document entities
├── repository/        # MongoRepository interfaces
├── service/
├── web/               # @RestController /api/v1/*
└── integration/ai/    # WebClient → ai-engine
```

---

## `@Document` ↔ collection mapping

| Java class (suggested) | `@Document(collection = "...")` | Notes |
|------------------------|-----------------------------------|--------|
| `UserDocument` | `users` | Unique index on `email` |
| `TransactionDocument` | `transactions` | `ObjectId userId` |
| `SubscriptionDocument` | `subscriptions` | `List<ObjectId> sourceTransactionIds` |
| `BudgetDocument` | `budgets` | Compound unique: user + category + period |
| `DebtDocument` | `debts` | |
| `FinancialGoalDocument` | `financial_goals` | |
| `AssistantSessionDocument` | `assistant_sessions` | |
| `AssistantMessageDocument` | `assistant_messages` | |

Use `@Id` for MongoDB `_id`. Use `@Indexed` / `@CompoundIndex` where [DATA-MODEL.md](./DATA-MODEL.md) lists indexes (or rely on [create-indexes.mongodb.js](../indexes/create-indexes.mongodb.js) for dev).

---

## Field naming (camelCase in Java = camelCase in BSON)

Spring Data maps Java property names to document fields by default. Keep names identical to DATA-MODEL:

| Document field | Java type (suggested) |
|----------------|------------------------|
| `userId` | `ObjectId` |
| `email`, `passwordHash`, `name` | `String` |
| `amount`, `limitAmount`, `balance` | `Double` or `BigDecimal` |
| `type` | `String` (`income` / `expense`) |
| `date`, `deadline`, `nextRenewal` | `Instant` or `LocalDate` (team: pick one, use consistently) |
| `createdAt`, `updatedAt` | `Instant` |

---

## Frontend REST JSON (live mode)

Mock UI in `frontend/` uses some different names. Map in **DTOs / controllers**, not in MongoDB:

| MongoDB / `@Document` | Frontend / API response (optional alias) |
|---------------------|------------------------------------------|
| `limitAmount` | `limit` |
| `title` (goals) | `name` |
| `deadline` | `targetDate` |
| `interestRate` | `apr` |
| (add later) `minimumPayment` on debts | `minimumPayment` |

Store **canonical** fields per DATA-MODEL; transform for API if the frontend expects aliases.

---

## AI integration

See [BACKEND-INTEGRATION.md](./BACKEND-INTEGRATION.md). Backend loads `TransactionDocument` rows, maps to `ai-engine` `Transaction` Pydantic model, calls `/v1/subscriptions/analyze` (or `/api/v1/subscriptions/detect`), then persists `SubscriptionDocument`.

---

## Dev database

Member 4 provides indexes + seed:

```powershell
mongosh "mongodb://localhost:27017/finwise" database/indexes/create-indexes.mongodb.js
mongosh "mongodb://localhost:27017/finwise" database/seeds/seed-finwise.mongodb.js
```

`GET /api/v1/health` should verify MongoDB connectivity once implemented.

---

## References

- [DATA-MODEL.md](./DATA-MODEL.md)
- [BACKEND-INTEGRATION.md](./BACKEND-INTEGRATION.md)
- [docs/integration-guide.md](../../docs/integration-guide.md)
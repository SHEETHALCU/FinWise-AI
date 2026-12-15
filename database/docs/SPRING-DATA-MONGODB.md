# Spring Data MongoDB – implementation guide (Member 2)

Aligns with **Spring Boot 4.2.0** and [DATA-MODEL.md](./DATA-MODEL.md) **v2.1**.

Implement behavioral contracts from DATA-MODEL (email normalize, budget spent recompute, assistant session lifecycle) in services — not only in `@Document` fields.

---

## Connection (`application.yml`)

```yaml
spring:
  application:
    name: finwise-backend
  mongodb:
    uri: ${MONGODB_URI:mongodb://localhost:27017/finwise}
  data:
    mongodb:
      representation:
        big-decimal: decimal128
```

- **URI:** `spring.mongodb.uri` (Boot 4.x).
- **BigDecimal:** `spring.data.mongodb.representation.big-decimal: decimal128` is **required**. Default `unspecified` is not acceptable for FinWise money fields.

Optional per-field:

```java
@Field(targetType = FieldType.DECIMAL128)
private BigDecimal amount;
```

**Do not** persist money as `double`/`Double`.

---

## Email normalization

On register / email change:

```java
String normalized = email.trim().toLowerCase(Locale.ROOT);
```

Persist `normalized` only. Unique index on `email` enforces uniqueness. Map duplicate key → HTTP 409.

---

## ObjectId and REST DTOs

| Layer | Type |
|-------|------|
| `@Document` | `ObjectId` for `_id`, `userId`, `sessionId`, `sourceTransactionIds`, `duplicateOfId` |
| JSON API | hex **String** |

Parse path/body ids with validation; invalid hex → 400.

---

## Dates / timezones

- Financial fields: **`LocalDate`** ↔ BSON Date at UTC midnight.
- Audit fields: **`Instant`** (UTC).
- No manual `JavaTimeModule` — Boot 4.2 / Jackson 3 auto-configures JSR-310.
- `periodKey` = `String.format("%04d-%02d", date.getYear(), date.getMonthValue())` from **LocalDate**, never from zoned Instant.

---

## Budget `spent` service rule

After any transaction write that can affect budgets, recompute:

```text
spent = sum(expense.amount) where category + periodKey match
```

Use aggregation or repository sum; write Decimal128 result back to `budgets.spent`. Recompute old and new keys on category/date changes. See DATA-MODEL §B.

---

## Assistant session service rule

- Messages always reference `sessionId`.
- Missing `sessionId` on send → latest session or create.
- Update session `updatedAt` after each message pair.
- See DATA-MODEL §A.

---

## `_class` and indexes

Disable `_class` via `DefaultMongoTypeMapper(null)` (see prior snippet / Boot 4 wiring).

| Env | Indexes |
|-----|---------|
| Dev | [create-indexes.mongodb.js](../indexes/create-indexes.mongodb.js) |
| Prod | same script; `auto-index-creation: false` |

---

## Entity map

| Class | Collection |
|-------|------------|
| `UserDocument` | `users` (`role`, `plan`, `preferences`) |
| `TransactionDocument` | `transactions` |
| `SubscriptionDocument` | `subscriptions` |
| `BudgetDocument` | `budgets` |
| `DebtDocument` | `debts` |
| `FinancialGoalDocument` | `financial_goals` |
| `AssistantSessionDocument` | `assistant_sessions` |
| `AssistantMessageDocument` | `assistant_messages` |

---

## Integration

[INTEGRATION-CONTRACTS.md](./INTEGRATION-CONTRACTS.md)

```powershell
mongosh "mongodb://localhost:27017/finwise" database/indexes/create-indexes.mongodb.js
mongosh "mongodb://localhost:27017/finwise" database/seeds/seed-finwise.mongodb.js
```
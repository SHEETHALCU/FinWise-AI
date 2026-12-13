# Spring Data MongoDB – implementation guide (Member 2)

Aligns with [backend/README.md](../../backend/README.md): **Java 21**, **Spring Boot 4.2**, **Spring Data MongoDB**, **`MONGODB_URI`**.

**Single source of truth for fields:** [DATA-MODEL.md](./DATA-MODEL.md) (v1.1 — money, dates, indexes).

---

## Connection

Spring Boot **4.2.0** (`application.yml`):

```yaml
spring:
  mongodb:
    uri: ${MONGODB_URI}
```

From [.env.example](../../.env.example): `mongodb://localhost:27017/finwise`

---

## Money mapping (confirmed)

| MongoDB BSON | Java |
|--------------|------|
| `Decimal128` | `java.math.BigDecimal` |

**Money fields** (all `BigDecimal`, scale 2 at API boundary):

- `TransactionDocument.amount`
- `SubscriptionDocument.amount`
- `BudgetDocument.limitAmount`
- `DebtDocument.principal`, `balance`
- `FinancialGoalDocument.targetAmount`, `currentAmount`
- `DebtDocument.interestRate` (percent, not currency — still `BigDecimal`)

**Non-money decimals:**

- `SubscriptionDocument.confidence` → `Double` (0–1)

Example entity fragment:

```java
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import org.bson.types.ObjectId;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "transactions")
public class TransactionDocument {
  @Id private ObjectId id;
  private ObjectId userId;
  private BigDecimal amount;
  private String type;
  private String category;
  private String description;
  private LocalDate date;
  private Instant createdAt;
  private Instant updatedAt;
}
```

Spring Data MongoDB converts `BigDecimal` ↔ `Decimal128` without `@Field` in typical setups.

---

## Date & time mapping (confirmed)

| Semantics | Java | Example fields |
|-----------|------|----------------|
| UTC instant | `java.time.Instant` | `createdAt`, `updatedAt`; `AssistantMessageDocument.createdAt` |
| Calendar date only | `java.time.LocalDate` | `TransactionDocument.date`, `nextRenewal`, `dueDate`, `deadline` |

**JSON API:**

- `Instant` → ISO-8601 with timezone (`...Z`)
- `LocalDate` → `YYYY-MM-DD`

Configure Jackson JavaTimeModule as usual for Spring Boot 4.

---

## `assistant_messages` index & queries

Index (created by [create-indexes.mongodb.js](../indexes/create-indexes.mongodb.js)):

```text
{ userId: 1, sessionId: 1, createdAt: 1 }
```

**Repository query pattern** (always include `userId` from security context):

```java
findByUserIdAndSessionIdOrderByCreatedAtAsc(ObjectId userId, ObjectId sessionId);
```

Do not expose message listing without matching both `userId` and `sessionId`.

---

## `@Document` ↔ collection mapping

| Java class (suggested) | Collection |
|------------------------|------------|
| `UserDocument` | `users` |
| `TransactionDocument` | `transactions` |
| `SubscriptionDocument` | `subscriptions` |
| `BudgetDocument` | `budgets` |
| `DebtDocument` | `debts` |
| `FinancialGoalDocument` | `financial_goals` |
| `AssistantSessionDocument` | `assistant_sessions` |
| `AssistantMessageDocument` | `assistant_messages` |

---

## Frontend DTO aliases

Map in controllers; **do not** rename BSON fields:

| Stored field | Frontend alias |
|--------------|----------------|
| `limitAmount` | `limit` |
| `title` | `name` |
| `deadline` | `targetDate` |
| `interestRate` | `apr` |

---

## Dev database

```powershell
mongosh "mongodb://localhost:27017/finwise" database/indexes/create-indexes.mongodb.js
mongosh "mongodb://localhost:27017/finwise" database/seeds/seed-finwise.mongodb.js
```

Re-run index script after v1.1 to replace old `assistant_messages` index if it exists:

```javascript
db.assistant_messages.dropIndex("assistant_messages_sessionId_createdAt")
```

---

## References

- [DATA-MODEL.md](./DATA-MODEL.md)
- [BACKEND-INTEGRATION.md](./BACKEND-INTEGRATION.md)
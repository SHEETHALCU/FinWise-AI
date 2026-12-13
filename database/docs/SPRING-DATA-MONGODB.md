# Spring Data MongoDB – implementation guide (Member 2)

Aligns with **Spring Boot 4.2.0** and [DATA-MODEL.md](./DATA-MODEL.md) **v2.0**.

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

- **URI:** use `spring.mongodb.uri` in Spring Boot 4.x (`spring.data.mongodb.uri` is deprecated but still works).
- **BigDecimal:** set `spring.data.mongodb.representation.big-decimal: decimal128` explicitly. The default is `unspecified` — do **not** assume Decimal128 without this property (Spring Data MongoDB’s default representation has changed across versions).

### Additional mapping safety

On money fields you may also use:

```java
@Field(targetType = FieldType.DECIMAL128)
private BigDecimal amount;
```

Use **one** strategy: global `representation.big-decimal` **plus** field annotation only if you need overrides.

**Do not** persist money as `double`/`Double`.

---

## ObjectId and REST DTOs

| Layer | Type |
|-------|------|
| `@Document` / repository | `org.bson.types.ObjectId` for `_id`, `userId`, `sessionId`, refs |
| JSON API | **String** (hex) for `id`; omit `userId` on responses |

Example:

```java
public record TransactionResponse(
    String id,
    String merchant,
    String notes,
    String category,
    String type,
    BigDecimal amount,
    LocalDate date
) {
  static TransactionResponse from(TransactionDocument doc) {
    return new TransactionResponse(
        doc.getId().toHexString(),
        doc.getMerchant(),
        doc.getNotes(),
        doc.getCategory(),
        doc.getType(),
        doc.getAmount().setScale(2, RoundingMode.HALF_UP),
        doc.getDate()
    );
  }
}
```

Parse path params: `new ObjectId(idHex)` with validation; return 400 on invalid hex.

---

## Date and time (Jackson / Spring Boot 4.2)

- **Do not** document or configure legacy `JavaTimeModule` manually — Spring Boot **4.2** configures JSR-310 (Jackson 3) automatically.
- Use **`Instant`** and **`LocalDate`** on `@Document` fields per DATA-MODEL.
- API JSON: `Instant` → ISO-8601 UTC; `LocalDate` → `yyyy-MM-dd`.

---

## `_class` field and index management

### `_class` metadata

Spring Data MongoDB may write a `_class` field by default. For FinWise (fixed collection schemas):

**Recommended:** disable type discrimination:

```java
@Configuration
public class MongoConvertersConfig {

  @Bean
  public MongoCustomConversions mongoCustomConversions() {
    return MongoCustomConversions.create(null);
  }

  @Bean
  public MappingMongoConverter mappingMongoConverter(
      MongoDatabaseFactory factory,
      MongoMappingContext context,
      MongoCustomConversions conversions) {
    DbRefResolver dbRefResolver = new DefaultDbRefResolver(factory);
    MappingMongoConverter converter = new MappingMongoConverter(dbRefResolver, context);
    converter.setCustomConversions(conversions);
    converter.setTypeMapper(new DefaultMongoTypeMapper(null));
    converter.afterPropertiesSet();
    return converter;
  }
}
```

(Adjust bean wiring to match your Spring Boot 4 auto-config; goal is **`DefaultMongoTypeMapper(null)`**.)

### Indexes

| Environment | Strategy |
|-------------|----------|
| **Dev / Member 4** | Run [create-indexes.mongodb.js](../indexes/create-indexes.mongodb.js) |
| **CI / prod** | Same script in deploy pipeline **or** `@Indexed` on entities |
| **Production** | Prefer **`spring.mongodb.auto-index-creation: false`** and managed scripts |

Keep Java `@CompoundIndex` definitions in sync with `database/indexes/` when you add them.

---

## Entity ↔ collection map

See DATA-MODEL v2 for all fields. Suggested classes:

| Class | Collection |
|-------|------------|
| `UserDocument` | `users` |
| `TransactionDocument` | `transactions` |
| `SubscriptionDocument` | `subscriptions` |
| `BudgetDocument` | `budgets` |
| `DebtDocument` | `debts` |
| `FinancialGoalDocument` | `financial_goals` |
| `AssistantSessionDocument` | `assistant_sessions` |
| `AssistantMessageDocument` | `assistant_messages` |

Embed `UserPreferences` inside `UserDocument` for `preferences.*`.

---

## Integration

- Frontend/API field aliases: [INTEGRATION-CONTRACTS.md](./INTEGRATION-CONTRACTS.md)
- AI mappings: same document §3

---

## Dev database

```powershell
mongosh "mongodb://localhost:27017/finwise" database/indexes/create-indexes.mongodb.js
mongosh "mongodb://localhost:27017/finwise" database/seeds/seed-finwise.mongodb.js
```
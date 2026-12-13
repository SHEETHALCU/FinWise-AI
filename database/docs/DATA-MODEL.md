# FinWise AI – MongoDB data model (v2.0)

**Owner:** Member 4 · **Consumers:** Spring Boot `@Document` models, integration contracts in [INTEGRATION-CONTRACTS.md](./INTEGRATION-CONTRACTS.md)

**Rules:** Every user-owned document includes **`userId`** (`ObjectId`). Backend enforces JWT scope on all queries.

**Legend:** **R** = required · **O** = optional

---

## Global conventions

### Money (BSON / Java)

| BSON | Java | Fields |
|------|------|--------|
| **Decimal128** | **BigDecimal** | All currency amounts |

- Rounding at boundaries: `setScale(2, RoundingMode.HALF_UP)`.
- Configure `spring.data.mongodb.representation.big-decimal: decimal128` in the backend (see [SPRING-DATA-MONGODB.md](./SPRING-DATA-MONGODB.md)); do not rely on implicit defaults.
- `confidence` is **not** money → **double**.

### Dates

| Semantics | BSON | Java | Fields |
|-----------|------|------|--------|
| UTC instant | Date | **Instant** | `createdAt`, `updatedAt`, `assistant_messages.createdAt` |
| Calendar date | Date (00:00 UTC) | **LocalDate** | `date`, `nextRenewalDate`, `lastChargedDate`, `dueDate`, `deadline` |

### Identifiers in JSON APIs

- `_id` ↔ API `id` (**string** hex at REST boundary).
- `userId` stored as **ObjectId**; not sent from frontend on create.

---

## 1. `users`

| Field | BSON | R/O | Notes |
|-------|------|-----|--------|
| `_id` | ObjectId | R | auto |
| `email` | string | R | unique, lowercase |
| `passwordHash` | string | R | BCrypt; never in API |
| `name` | string | R | |
| `monthlyIncomeTarget` | Decimal128 | O | planning / AI income hint |
| `role` | string | O | e.g. `Personal Plan` |
| `preferences` | object | O | embedded (below) |
| `preferences.currency` | string | O | default `USD` |
| `preferences.renewalAlerts` | bool | O | |
| `preferences.renewalAlertDays` | int | O | e.g. `3` |
| `preferences.budgetAlerts` | bool | O | |
| `preferences.aiWeeklyDigest` | bool | O | |
| `createdAt` | Date | R | Instant |
| `updatedAt` | Date | R | Instant |

**Indexes:** `{ email: 1 }` unique

---

## 2. `transactions`

| Field | BSON | R/O | Notes |
|-------|------|-----|--------|
| `_id` | ObjectId | R | |
| `userId` | ObjectId | R | |
| `merchant` | string | R | separate from notes |
| `notes` | string | O | UI “notes” |
| `category` | string | R | |
| `type` | string | R | `income` \| `expense` |
| `amount` | Decimal128 | R | positive |
| `date` | Date | R | LocalDate |
| `createdAt` | Date | R | Instant |
| `updatedAt` | Date | R | Instant |

**Indexes:** `{ userId: 1, date: -1 }`, `{ userId: 1, category: 1 }`

---

## 3. `subscriptions`

| Field | BSON | R/O | Notes |
|-------|------|-----|--------|
| `_id` | ObjectId | R | |
| `userId` | ObjectId | R | |
| `name` | string | R | |
| `category` | string | O | service category |
| `amount` | Decimal128 | R | per cycle |
| `billingCycle` | string | R | `weekly` \| `biweekly` \| `monthly` \| `quarterly` \| `yearly` |
| `nextRenewalDate` | Date | O | LocalDate |
| `lastChargedDate` | Date | O | LocalDate |
| `status` | string | R | `active` \| `unused` \| `duplicate` \| `cancelled` |
| `duplicateOf` | string | O | peer plan name when `duplicate` |
| `confidence` | double | O | 0–1 |
| `lastUsedDaysAgo` | int | O | UI / heuristics |
| `aiInsight` | string | O | |
| `sourceTransactionIds` | array of ObjectId | O | detection lineage |
| `createdAt` | Date | R | Instant |
| `updatedAt` | Date | R | Instant |

**Indexes:** `{ userId: 1, status: 1 }`, `{ userId: 1, nextRenewalDate: 1 }`

---

## 4. `budgets`

| Field | BSON | R/O | Notes |
|-------|------|-----|--------|
| `_id` | ObjectId | R | |
| `userId` | ObjectId | R | |
| `category` | string | R | |
| `limitAmount` | Decimal128 | R | API alias `limit` |
| `spent` | Decimal128 | R | denormalized; backend updates from transactions |
| `periodKey` | string | R | `YYYY-MM` for uniqueness |
| `period` | string | O | display label e.g. `December 2026` (API) |
| `createdAt` | Date | R | Instant |
| `updatedAt` | Date | R | Instant |

**Indexes:** unique `{ userId: 1, category: 1, periodKey: 1 }`, `{ userId: 1, periodKey: 1 }`

---

## 5. `debts`

| Field | BSON | R/O | Notes |
|-------|------|-----|--------|
| `_id` | ObjectId | R | |
| `userId` | ObjectId | R | |
| `name` | string | R | |
| `lender` | string | O | |
| `principal` | Decimal128 | R | original; API `originalAmount` |
| `balance` | Decimal128 | R | |
| `interestRate` | Decimal128 | O | APR %; API `apr` |
| `minimumPayment` | Decimal128 | O | |
| `dueDate` | Date | O | LocalDate |
| `createdAt` | Date | R | Instant |
| `updatedAt` | Date | R | Instant |

**Indexes:** `{ userId: 1 }`

---

## 6. `financial_goals`

| Field | BSON | R/O | Notes |
|-------|------|-----|--------|
| `_id` | ObjectId | R | |
| `userId` | ObjectId | R | |
| `title` | string | R | API alias `name` |
| `targetAmount` | Decimal128 | R | |
| `currentAmount` | Decimal128 | R | default 0 |
| `monthlyContribution` | Decimal128 | O | |
| `deadline` | Date | O | LocalDate; API `targetDate` |
| `createdAt` | Date | R | Instant |
| `updatedAt` | Date | R | Instant |

**Indexes:** `{ userId: 1 }`

---

## 7. `assistant_sessions`

| Field | BSON | R/O | Notes |
|-------|------|-----|--------|
| `_id` | ObjectId | R | |
| `userId` | ObjectId | R | |
| `title` | string | O | |
| `createdAt` | Date | R | Instant |
| `updatedAt` | Date | R | Instant |

**Indexes:** `{ userId: 1, updatedAt: -1 }`

---

## 8. `assistant_messages`

| Field | BSON | R/O | Notes |
|-------|------|-----|--------|
| `_id` | ObjectId | R | |
| `userId` | ObjectId | R | denormalized |
| `sessionId` | ObjectId | R | |
| `role` | string | R | `user` \| `assistant` |
| `content` | string | R | |
| `highlights` | array of string | O | assistant messages |
| `usedLlm` | bool | O | assistant; from AI `used_llm` |
| `createdAt` | Date | R | Instant; API `timestamp` |

**Indexes:** `{ userId: 1, sessionId: 1, createdAt: 1 }`

---

## Apply indexes & seeds

```powershell
mongosh "mongodb://localhost:27017/finwise" database/indexes/create-indexes.mongodb.js
mongosh "mongodb://localhost:27017/finwise" database/seeds/seed-finwise.mongodb.js
```

---

## Version history

| Version | Change |
|---------|--------|
| v1.1 | BigDecimal/Decimal128, dates, assistant index |
| **v2.0** | Full eight collections aligned with frontend + AI; budgets `spent`; users `preferences`; integration contracts |
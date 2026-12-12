# FinWise AI – MongoDB data model (v1.1)

**Owner:** Member 4 (Database & Integration)  
**Consumers:** Member 2 (Spring Data MongoDB + REST APIs), Member 3 (reads transactions via API only)

Store **one `userId` on every user-owned document** (type: ObjectId, same as `users._id`). Backend must filter all queries by authenticated `userId`.

---

## Entity relationship (logical)

```mermaid
erDiagram
  USERS ||--o{ TRANSACTIONS : owns
  USERS ||--o{ SUBSCRIPTIONS : owns
  USERS ||--o{ BUDGETS : owns
  USERS ||--o{ DEBTS : owns
  USERS ||--o{ FINANCIAL_GOALS : owns
  USERS ||--o{ ASSISTANT_SESSIONS : owns
  ASSISTANT_SESSIONS ||--o{ ASSISTANT_MESSAGES : contains
  SUBSCRIPTIONS }o--o{ TRANSACTIONS : linked_by_ids
```

---

## Conventions

| Rule | Example |
|------|---------|
| Collection names | lowercase plural: `users`, `transactions` |
| IDs | MongoDB `_id`; foreign key field `userId` |
| Money | **Decimal128** in BSON ↔ **`java.math.BigDecimal`** in Spring (see below) |
| Calendar dates | **LocalDate** semantics (transaction day, renewals, deadlines) |
| Timestamps | **Instant** semantics (`createdAt`, `updatedAt`, message times) |
| Enums | string fields with allowed values documented below |

### Money (final — Member 2 / Spring Data MongoDB)

| BSON (MongoDB) | Java (`@Document`) | Fields |
|----------------|-------------------|--------|
| `Decimal128` | `BigDecimal` | `amount`, `limitAmount`, `principal`, `balance`, `targetAmount`, `currentAmount` |

- **Currency:** USD assumed for v1; store **amounts only** (no currency column until i18n).
- **Scale:** Use **2 decimal places** at API/UI boundaries (`setScale(2, RoundingMode.HALF_IGN)` when persisting or in DTO mapping).
- **Not money:** `confidence` (0–1) and `interestRate` (annual %, e.g. `5.25`) → `BigDecimal` with appropriate scale, or `Double` if Member 2 prefers; default here: **`BigDecimal`** for `interestRate`, **`Double`** for `confidence`.

Spring Data MongoDB maps `BigDecimal` to **Decimal128** by default. Do not use `double`/`Double` for persisted money fields.

### Date & time (final)

| Semantics | Java type | BSON | Example fields |
|-----------|-----------|------|----------------|
| **UTC instant** (audit / chat event time) | `Instant` | `Date` (UTC) | `createdAt`, `updatedAt` on all collections; `assistant_messages.createdAt` |
| **Calendar date** (no time-of-day) | `LocalDate` | `Date` at **00:00:00.000 UTC** for that day (Spring default converter) | `transactions.date`, `subscriptions.nextRenewal`, `debts.dueDate`, `financial_goals.deadline` |

- API JSON: instants as ISO-8601 UTC (`2025-12-01T10:15:30Z`); calendar dates as **`YYYY-MM-DD`**.
- Do not mix `LocalDateTime` for domain dates in v1.

### `assistant_messages` index (final)

Compound index: **`{ userId: 1, sessionId: 1, createdAt: 1 }`**.

- Every read must filter by authenticated **`userId`** and **`sessionId`** (defense in depth; `userId` is denormalized on each message).
- Supports chronological history inside a session for one user.
- Replaces `{ sessionId: 1, createdAt: 1 }` only (session-only index removed so queries stay user-scoped).

---

## 1. `users`

| Field | Type | Required | Notes |
|-------|------|----------|--------|
| `_id` | ObjectId | auto | |
| `email` | string | yes | unique, lowercase |
| `passwordHash` | string | yes | bcrypt from backend only |
| `name` | string | yes | |
| `createdAt` | Date (Instant) | yes | |
| `updatedAt` | Date (Instant) | yes | |

**Indexes:** unique `{ email: 1 }`

**Sample:**

```json
{
  "email": "alex@example.com",
  "passwordHash": "$2b$...",
  "name": "Alex",
  "createdAt": "2025-12-01T10:00:00.000Z",
  "updatedAt": "2025-12-01T10:00:00.000Z"
}
```

---

## 2. `transactions`

| Field | Type | Required | Notes |
|-------|------|----------|--------|
| `userId` | ObjectId | yes | ref `users` |
| `amount` | Decimal128 | yes | `BigDecimal`; positive; use `type` for direction |
| `type` | string | yes | `income` \| `expense` |
| `category` | string | yes | e.g. `subscriptions`, `salary`, `food` |
| `description` | string | no | merchant / note |
| `date` | Date (LocalDate) | yes | calendar transaction date |
| `createdAt` | Date (Instant) | yes | |
| `updatedAt` | Date (Instant) | yes | |

**Indexes:** `{ userId: 1, date: -1 }`, `{ userId: 1, category: 1 }`

---

## 3. `subscriptions`

| Field | Type | Required | Notes |
|-------|------|----------|--------|
| `userId` | ObjectId | yes | |
| `name` | string | yes | e.g. Netflix |
| `amount` | Decimal128 | yes | `BigDecimal`; per billing cycle |
| `billingCycle` | string | yes | `monthly` \| `yearly` \| `weekly` |
| `nextRenewal` | Date (LocalDate) | no | |
| `status` | string | yes | `active` \| `cancelled` \| `forgotten` |
| `sourceTransactionIds` | ObjectId[] | no | links to `transactions` |
| `confidence` | double | no | 0–1 from AI detection |
| `createdAt` | Date (Instant) | yes | |
| `updatedAt` | Date (Instant) | yes | |

**Indexes:** `{ userId: 1, status: 1 }`

---

## 4. `budgets`

| Field | Type | Required | Notes |
|-------|------|----------|--------|
| `userId` | ObjectId | yes | |
| `category` | string | yes | matches transaction categories |
| `limitAmount` | Decimal128 | yes | `BigDecimal` |
| `period` | string | yes | `YYYY-MM` |
| `createdAt` | Date (Instant) | yes | |
| `updatedAt` | Date (Instant) | yes | |

**Indexes:** unique compound `{ userId: 1, category: 1, period: 1 }`

---

## 5. `debts`

| Field | Type | Required | Notes |
|-------|------|----------|--------|
| `userId` | ObjectId | yes | |
| `name` | string | yes | |
| `principal` | Decimal128 | yes | `BigDecimal`; original amount |
| `balance` | Decimal128 | yes | `BigDecimal`; remaining |
| `interestRate` | Decimal128 | no | `BigDecimal`; annual % (e.g. `5.25`) |
| `dueDate` | Date (LocalDate) | no | |
| `createdAt` | Date (Instant) | yes | |
| `updatedAt` | Date (Instant) | yes | |

**Indexes:** `{ userId: 1 }`

---

## 6. `financial_goals`

| Field | Type | Required | Notes |
|-------|------|----------|--------|
| `userId` | ObjectId | yes | |
| `title` | string | yes | |
| `targetAmount` | Decimal128 | yes | `BigDecimal` |
| `currentAmount` | Decimal128 | yes | `BigDecimal`; default 0 |
| `deadline` | Date (LocalDate) | no | |
| `createdAt` | Date (Instant) | yes | |
| `updatedAt` | Date (Instant) | yes | |

**Indexes:** `{ userId: 1 }`

---

## 7. `assistant_sessions`

| Field | Type | Required | Notes |
|-------|------|----------|--------|
| `userId` | ObjectId | yes | |
| `title` | string | no | optional label |
| `createdAt` | Date (Instant) | yes | |
| `updatedAt` | Date (Instant) | yes | |

**Indexes:** `{ userId: 1, updatedAt: -1 }`

---

## 8. `assistant_messages`

| Field | Type | Required | Notes |
|-------|------|----------|--------|
| `sessionId` | ObjectId | yes | ref `assistant_sessions` |
| `userId` | ObjectId | yes | denormalized for security checks |
| `role` | string | yes | `user` \| `assistant` |
| `content` | string | yes | |
| `createdAt` | Date (Instant) | yes | |

**Indexes:** `{ userId: 1, sessionId: 1, createdAt: 1 }`

---

## Apply indexes

From repository root:

```powershell
mongosh "mongodb://localhost:27017/finwise" database/indexes/create-indexes.mongodb.js
```

Script file: [../indexes/create-indexes.mongodb.js](../indexes/create-indexes.mongodb.js).

## Seed dev data

```powershell
mongosh "mongodb://localhost:27017/finwise" database/seeds/seed-finwise.mongodb.js
```

Details: [../seeds/README.md](../seeds/README.md).

---

## Version history

| Version | Date | Change |
|---------|------|--------|
| v1 draft | 2025-12 | Initial collections for FinWise AI Phase 2 |
| v1.1 | 2025-12 | Final money (`BigDecimal`/Decimal128), `LocalDate` vs `Instant`, `assistant_messages` index |

When fields change, bump version here and notify Member 2 before they merge API changes.
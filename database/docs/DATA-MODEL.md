# FinWise AI – MongoDB data model (v2.1)

**Owner:** Member 4 · **Consumers:** Spring Boot `@Document` models · [INTEGRATION-CONTRACTS.md](./INTEGRATION-CONTRACTS.md)

**Rules:** Every user-owned document includes **`userId`** (`ObjectId`). Backend enforces JWT scope on all queries.

**Legend:** **R** = required · **O** = optional

This document is the **backend implementation contract**. No schema redesign — finalize consistency rules only.

**ER diagram (download):** [er-diagram.svg](./er-diagram.svg) — open the file and use Save As, or right-click the image and save it.

---

## Global conventions

### Money (BSON / Java)

| BSON | Java | Fields |
|------|------|--------|
| **Decimal128** | **BigDecimal** | All currency amounts (see checklist below) |

- Rounding at write/API boundaries: `setScale(2, RoundingMode.HALF_UP)`.
- Backend **must** set `spring.data.mongodb.representation.big-decimal: decimal128` ([SPRING-DATA-MONGODB.md](./SPRING-DATA-MONGODB.md)).
- Seeds **must** use `NumberDecimal(...)` / Decimal128 — never JSON floats as the source of truth.
- `confidence` is **not** money → **double**.

**Monetary fields (all Decimal128):**

| Collection | Fields |
|------------|--------|
| `users` | `monthlyIncomeTarget` |
| `transactions` | `amount` |
| `subscriptions` | `amount` |
| `budgets` | `limitAmount`, `spent` |
| `debts` | `principal`, `balance`, `interestRate`, `minimumPayment` |
| `financial_goals` | `targetAmount`, `currentAmount`, `monthlyContribution` |

### Dates and timezones

| Semantics | BSON | Java | Fields |
|-----------|------|------|--------|
| UTC instant | Date | **Instant** | `createdAt`, `updatedAt`, `assistant_messages.createdAt` |
| Calendar (financial) date | Date at **00:00:00.000 UTC** | **LocalDate** | `transactions.date`, `nextRenewalDate`, `lastChargedDate`, `dueDate`, `deadline` |

**Rules:**

1. API accepts/returns financial dates as **`YYYY-MM-DD`** (no time, no offset).
2. Persist calendar dates as UTC midnight for that civil date (e.g. `2025-12-01` → `2025-12-01T00:00:00.000Z`). Never store a wall-clock local Instant for financial dates.
3. Derive `budgets.periodKey` (`YYYY-MM`) from the transaction’s **`LocalDate` year-month**, not from an Instant converted in a user timezone (avoids day-boundary drift).
4. Audit timestamps (`createdAt` / `updatedAt`) are always **UTC Instants**.
5. Display timezone is a UI concern (`preferences` may later add `timezone`; not required for v2.1 storage).

### Email normalization

Before insert/update of `users.email`:

1. Trim whitespace.
2. Lowercase (`Locale.ROOT`).
3. Persist only the normalized value.
4. Enforce uniqueness via unique index `{ email: 1 }`.

Duplicate normalized email → **409 Conflict** at API.

### Identifiers (ObjectId references)

| Field | Type | Notes |
|-------|------|--------|
| `_id` | ObjectId | API `id` = hex **string** |
| `userId` | ObjectId | Set from JWT; never trust client on create |
| `sessionId` | ObjectId | → `assistant_sessions._id` |
| `sourceTransactionIds[]` | ObjectId | → `transactions._id` |
| `duplicateOfId` | ObjectId (O) | → peer `subscriptions._id` when known |
| `duplicateOf` | string (O) | Denormalized **name** for UI / AI (frontend contract) |

Do **not** store hex strings in ObjectId fields. Convert at the REST DTO boundary only.

### Enums (locked)

**Auth `users.role`:** `user` | `admin` (default `user`)

**Product tier `users.plan`:** free-form string for display (e.g. `Personal Plan`).  
**Not** the same as `role`. Frontend mock currently labels the plan as `role` — API should expose `plan`; map legacy UI field `role` ← `plan` until frontend renames.

**`subscriptions.status`:** `active` | `unused` | `duplicate` | `cancelled`

**`subscriptions.billingCycle`:** `weekly` | `biweekly` | `monthly` | `quarterly` | `yearly`  
(Must match AI `DetectedSubscription.cadence`.)

**`transactions.type`:** `income` | `expense`

**`assistant_messages.role`:** `user` | `assistant` (chat role — unrelated to `users.role`)

---

## Behavioral contracts

### A. Assistant sessions and messages

**Relationship:** `assistant_sessions` **1 → N** `assistant_messages` via `sessionId`. Every message **must** have a valid `sessionId` and matching `userId`.

**Creating a session**

| Path | Behavior |
|------|----------|
| Explicit | `POST /api/v1/assistant/sessions` → new session (`title` optional; default `"New chat"`) |
| Implicit | `POST /api/v1/assistant/messages` **without** `sessionId`: use the user’s latest session by `updatedAt`; if none exists, **create** one, then attach messages |
| New chat UI | Always call explicit create, then send messages with that `sessionId` |

**Sending a message (public backend)**

1. Resolve/create `sessionId` as above.
2. Insert user `assistant_messages` row (`role: user`).
3. Call AI Engine `POST /v1/assistant/chat` (backend-assembled payload — see integration contracts).
4. Insert assistant `assistant_messages` row (`role: assistant`, `content`, `highlights`, `usedLlm`).
5. Touch `assistant_sessions.updatedAt`.

**Reads:** `GET /api/v1/assistant/sessions/{sessionId}/messages` ordered by `createdAt` ascending. Alias `sessionId=default` means the user’s latest session (for current frontend).

**Deletes:** Deleting a session deletes its messages (`sessionId` match). Orphan messages are not allowed.

### B. Budget `spent` consistency (no double-counting)

`spent` is a **denormalized cache**. Source of truth = **`transactions`**.

**Canonical formula** for budget `(userId, category, periodKey)`:

```text
spent = SUM(amount)
  WHERE userId = budget.userId
    AND type = "expense"          -- income never counts
    AND category = budget.category
    AND year-month(date) = periodKey
```

**Update strategy (required):** on transaction **create / update / delete / recategorize**, **recompute** `spent` for every affected `(category, periodKey)` using the formula above. Prefer **full recompute** for touched keys over incremental ± deltas (deltas cause double-counting bugs).

| Event | Affects |
|-------|---------|
| Create expense | `(category, periodKey(date))` |
| Delete expense | same as create (recompute after delete) |
| Update amount / date / category / type | **old** key(s) and **new** key(s) |
| Recategorize | old category + new category for that period |
| Create/update budget only | set `spent` via formula once (do not leave stale 0 if txs exist) |

**Do not:**

- Add subscription `amount` into `spent` during AI refresh (subscriptions are not transactions).
- Count the same transaction twice.
- Count `income` toward `spent`.

Subscription refresh may refresh insights only; budget `spent` changes only when underlying expense transactions change (or when an admin rebuild job runs the formula).

---

## 1. `users`

| Field | BSON | R/O | Notes |
|-------|------|-----|--------|
| `_id` | ObjectId | R | auto |
| `email` | string | R | unique; **normalized** (trim + lowercase) |
| `passwordHash` | string | R | BCrypt; never in API |
| `name` | string | R | |
| `role` | string | R | auth: `user` \| `admin` (default `user`) |
| `plan` | string | O | product tier label e.g. `Personal Plan` (not auth) |
| `monthlyIncomeTarget` | Decimal128 | O | planning / AI `monthly_income` |
| `preferences` | object | O | embedded |
| `preferences.currency` | string | O | default `USD`; AI `Transaction.currency` |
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
| `notes` | string | O | AI `description` |
| `category` | string | R | |
| `type` | string | R | `income` \| `expense` |
| `amount` | Decimal128 | R | positive |
| `date` | Date | R | LocalDate @ UTC midnight |
| `createdAt` | Date | R | Instant |
| `updatedAt` | Date | R | Instant |

**Indexes:** `{ userId: 1, date: -1 }`, `{ userId: 1, category: 1 }`, `{ userId: 1, category: 1, date: -1 }` (budget spent queries)

---

## 3. `subscriptions`

| Field | BSON | R/O | Notes |
|-------|------|-----|--------|
| `_id` | ObjectId | R | |
| `userId` | ObjectId | R | |
| `name` | string | R | AI `canonical_merchant` |
| `category` | string | O | AI `service_category` |
| `amount` | Decimal128 | R | per cycle; AI `average_amount` |
| `billingCycle` | string | R | see enum; AI `cadence` |
| `nextRenewalDate` | Date | O | LocalDate; AI `next_renewal_date` |
| `lastChargedDate` | Date | O | LocalDate; AI `last_charged_date` |
| `status` | string | R | see enum |
| `duplicateOf` | string | O | peer **name** for UI |
| `duplicateOfId` | ObjectId | O | peer subscription `_id` when resolved |
| `confidence` | double | O | 0–1 |
| `lastUsedDaysAgo` | int | O | |
| `aiInsight` | string | O | |
| `sourceTransactionIds` | array of ObjectId | O | |
| `createdAt` | Date | R | Instant |
| `updatedAt` | Date | R | Instant |

**Status mapping from AI (backend):**

| Condition | `status` |
|-----------|----------|
| In a duplicate group | `duplicate` (+ set `duplicateOf` / `duplicateOfId`) |
| Else `forgotten_risk` ∈ {`medium`,`high`} | `unused` |
| Else | `active` |
| User cancels | `cancelled` |

**Indexes:** `{ userId: 1, status: 1 }`, `{ userId: 1, nextRenewalDate: 1 }`

---

## 4. `budgets`

| Field | BSON | R/O | Notes |
|-------|------|-----|--------|
| `_id` | ObjectId | R | |
| `userId` | ObjectId | R | |
| `category` | string | R | |
| `limitAmount` | Decimal128 | R | API `limit` |
| `spent` | Decimal128 | R | denormalized; formula in §B |
| `periodKey` | string | R | `YYYY-MM` |
| `period` | string | O | display e.g. `December 2025` |
| `createdAt` | Date | R | Instant |
| `updatedAt` | Date | R | Instant |

**Indexes:** unique `{ userId: 1, category: 1, periodKey: 1 }`, `{ userId: 1, periodKey: 1 }`

---

## 5. `debts`

| Field | BSON | R/O | Notes |
|-------|------|-----|--------|
| `_id` | ObjectId | R | |
| `userId` | ObjectId | R | |
| `name` | string | R | AI `DebtItem.name` |
| `lender` | string | O | |
| `principal` | Decimal128 | R | API `originalAmount` |
| `balance` | Decimal128 | R | AI `balance` |
| `interestRate` | Decimal128 | O | APR %; API `apr`; AI `apr_pct` |
| `minimumPayment` | Decimal128 | O | AI `minimum_payment` |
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
| `title` | string | R | API `name`; AI `SavingsGoal.name` |
| `targetAmount` | Decimal128 | R | AI `target_amount` |
| `currentAmount` | Decimal128 | R | AI `current_amount` |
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
| `userId` | ObjectId | R | denormalized; must match session owner |
| `sessionId` | ObjectId | R | → `assistant_sessions._id` |
| `role` | string | R | `user` \| `assistant` |
| `content` | string | R | |
| `highlights` | array of string | O | assistant only |
| `usedLlm` | bool | O | from AI `used_llm` |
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
| v2.0 | Eight collections; preferences; integration contracts |
| **v2.1** | Session lifecycle; budget spent formula; email normalize; date/TZ rules; `role` vs `plan`; `duplicateOfId`; AI field verification |
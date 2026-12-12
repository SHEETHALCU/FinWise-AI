# FinWise AI – MongoDB data model (draft v1)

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
| Money | `Decimal128` or **Number** (team: use Number in v1, round in UI) |
| Dates | ISO `Date` |
| Timestamps | `createdAt`, `updatedAt` on all main collections |
| Enums | string fields with allowed values documented below |

---

## 1. `users`

| Field | Type | Required | Notes |
|-------|------|----------|--------|
| `_id` | ObjectId | auto | |
| `email` | string | yes | unique, lowercase |
| `passwordHash` | string | yes | bcrypt from backend only |
| `name` | string | yes | |
| `createdAt` | Date | yes | |
| `updatedAt` | Date | yes | |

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
| `amount` | number | yes | positive value; use `type` for direction |
| `type` | string | yes | `income` \| `expense` |
| `category` | string | yes | e.g. `subscriptions`, `salary`, `food` |
| `description` | string | no | merchant / note |
| `date` | Date | yes | transaction date |
| `createdAt` | Date | yes | |
| `updatedAt` | Date | yes | |

**Indexes:** `{ userId: 1, date: -1 }`, `{ userId: 1, category: 1 }`

---

## 3. `subscriptions`

| Field | Type | Required | Notes |
|-------|------|----------|--------|
| `userId` | ObjectId | yes | |
| `name` | string | yes | e.g. Netflix |
| `amount` | number | yes | per billing cycle |
| `billingCycle` | string | yes | `monthly` \| `yearly` \| `weekly` |
| `nextRenewal` | Date | no | |
| `status` | string | yes | `active` \| `cancelled` \| `forgotten` |
| `sourceTransactionIds` | ObjectId[] | no | links to `transactions` |
| `confidence` | number | no | 0–1 from AI detection |
| `createdAt` | Date | yes | |
| `updatedAt` | Date | yes | |

**Indexes:** `{ userId: 1, status: 1 }`

---

## 4. `budgets`

| Field | Type | Required | Notes |
|-------|------|----------|--------|
| `userId` | ObjectId | yes | |
| `category` | string | yes | matches transaction categories |
| `limitAmount` | number | yes | |
| `period` | string | yes | `YYYY-MM` |
| `createdAt` | Date | yes | |
| `updatedAt` | Date | yes | |

**Indexes:** unique compound `{ userId: 1, category: 1, period: 1 }`

---

## 5. `debts`

| Field | Type | Required | Notes |
|-------|------|----------|--------|
| `userId` | ObjectId | yes | |
| `name` | string | yes | |
| `principal` | number | yes | original amount |
| `balance` | number | yes | remaining |
| `interestRate` | number | no | annual % |
| `dueDate` | Date | no | |
| `createdAt` | Date | yes | |
| `updatedAt` | Date | yes | |

**Indexes:** `{ userId: 1 }`

---

## 6. `financial_goals`

| Field | Type | Required | Notes |
|-------|------|----------|--------|
| `userId` | ObjectId | yes | |
| `title` | string | yes | |
| `targetAmount` | number | yes | |
| `currentAmount` | number | yes | default 0 |
| `deadline` | Date | no | |
| `createdAt` | Date | yes | |
| `updatedAt` | Date | yes | |

**Indexes:** `{ userId: 1 }`

---

## 7. `assistant_sessions`

| Field | Type | Required | Notes |
|-------|------|----------|--------|
| `userId` | ObjectId | yes | |
| `title` | string | no | optional label |
| `createdAt` | Date | yes | |
| `updatedAt` | Date | yes | |

**Indexes:** `{ userId: 1, updatedAt: -1 }`

---

## 8. `assistant_messages`

| Field | Type | Required | Notes |
|-------|------|----------|--------|
| `sessionId` | ObjectId | yes | ref `assistant_sessions` |
| `userId` | ObjectId | yes | denormalized for security checks |
| `role` | string | yes | `user` \| `assistant` |
| `content` | string | yes | |
| `createdAt` | Date | yes | |

**Indexes:** `{ sessionId: 1, createdAt: 1 }`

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

When fields change, bump version here and notify Member 2 before they merge API changes.
# Integration contracts (v2.1)

Maps **MongoDB canonical fields** ([DATA-MODEL.md](./DATA-MODEL.md) v2.1) to:

- **React frontend** via **public backend** `/api/v1/*`
- **Python AI Engine** (`ai-engine/app/schemas.py`) via **backend-only** HTTP (never from the browser)

Behavioral rules (sessions, budget `spent`, email, dates) live in DATA-MODEL §Behavioral contracts — backend must implement them.

---

## Endpoint boundaries

| Consumer | Calls | Examples |
|----------|--------|----------|
| Frontend | **Backend only** | `GET /api/v1/transactions`, `POST /api/v1/assistant/messages` |
| Backend | **AI Engine** (internal) | `POST /v1/subscriptions/analyze`, `POST /v1/assistant/chat` |
| AI Engine | Does **not** call MongoDB | — |

Base URLs: `VITE_API_BASE_URL` (frontend) · `AI_ENGINE_BASE_URL` (backend).

### Public backend vs AI Engine (do not confuse)

| Surface | Prefix | Caller |
|---------|--------|--------|
| Public REST | `/api/v1/*` on **Spring Boot** | Browser / React |
| AI Engine | `/v1/*` (and optional `/api/v1/*` aliases **on the AI service**) | Spring Boot only |

---

## 1. REST DTO conventions

| Rule | Backend |
|------|---------|
| Document `_id` | JSON string `id` (hex) |
| ObjectId refs | Hex strings in JSON; ObjectId in MongoDB |
| `userId` | Omit on responses; set from JWT on writes |
| Money in JSON | `BigDecimal` / 2dp; persist **Decimal128** |
| Calendar dates | `YYYY-MM-DD` ↔ LocalDate @ UTC midnight |
| Instants | ISO-8601 UTC |
| Email | Normalize (trim + lowercase) before persist |

---

## 2. Frontend ↔ MongoDB

### `users`

| MongoDB | API / frontend | Notes |
|---------|----------------|--------|
| `_id` | `id` | |
| `email` | `email` | normalized |
| `name` | `name` | |
| `role` | `accountRole` (preferred) | `user` \| `admin` |
| `plan` | `plan` **and** legacy UI `role` | Frontend mock uses `role: "Personal Plan"` → map from **`plan`** |
| `monthlyIncomeTarget` | `monthlyIncomeTarget` | |
| `preferences.*` | `settings.*` | currency, renewalAlerts, renewalAlertDays, budgetAlerts, aiWeeklyDigest |
| `passwordHash` | — | never exposed |

### `transactions`

| MongoDB | API / frontend |
|---------|----------------|
| `merchant` | `merchant` |
| `notes` | `notes` |
| `category` | `category` |
| `type` | `type` (`income` \| `expense`) |
| `amount` | `amount` |
| `date` | `date` (`YYYY-MM-DD`) |

### `subscriptions`

| MongoDB | API / frontend | Notes |
|---------|----------------|--------|
| `name` | `name` | |
| `category` | `category` | |
| `amount` | `amount` | |
| `billingCycle` | `billingCycle` | `weekly` \| `biweekly` \| `monthly` \| `quarterly` \| `yearly` |
| `nextRenewalDate` | `nextRenewalDate` | |
| `lastChargedDate` | `lastChargedDate` | |
| `status` | `status` | `active` \| `unused` \| `duplicate` \| `cancelled` |
| `duplicateOf` | `duplicateOf` | **name** string (UI) |
| `duplicateOfId` | `duplicateOfId` | optional hex id |
| `confidence` | `confidence` | |
| `lastUsedDaysAgo` | `lastUsedDaysAgo` | |
| `aiInsight` | `aiInsight` | |

### `budgets`

| MongoDB | API / frontend | Notes |
|---------|----------------|--------|
| `limitAmount` | `limit` | |
| `spent` | `spent` | maintained by DATA-MODEL §B formula |
| `periodKey` | — | internal |
| `period` | `period` | display |
| `category` | `category` | |

### `debts`

| MongoDB | API / frontend |
|---------|----------------|
| `name` | `name` |
| `lender` | `lender` |
| `principal` | `originalAmount` |
| `balance` | `balance` |
| `interestRate` | `apr` |
| `minimumPayment` | `minimumPayment` |
| `dueDate` | `dueDate` |

### `financial_goals`

| MongoDB | API / frontend |
|---------|----------------|
| `title` | `name` |
| `targetAmount` | `targetAmount` |
| `currentAmount` | `currentAmount` |
| `monthlyContribution` | `monthlyContribution` |
| `deadline` | `targetDate` |

### Assistant (sessions + messages)

| Public endpoint | Behavior |
|-----------------|----------|
| `POST /api/v1/assistant/sessions` | Create session |
| `GET /api/v1/assistant/sessions` | List user’s sessions (`updatedAt` desc) |
| `GET /api/v1/assistant/sessions/{id}/messages` | Messages for session (`id=default` → latest) |
| `POST /api/v1/assistant/messages` | Body: `{ "message": "...", "sessionId?": "..." }` — see DATA-MODEL §A |

| MongoDB `assistant_messages` | API |
|------------------------------|-----|
| `role` | `role` (`user` \| `assistant`) |
| `content` | `content` |
| `createdAt` | `timestamp` |
| `highlights` | `highlights` |
| `usedLlm` | `usedLlm` |
| `sessionId` | `sessionId` (hex) |

---

## 3. MongoDB ↔ AI Engine (`ai-engine/app/schemas.py`)

Verified against current Pydantic models. Money crossing to AI becomes **`float`**; dates become **`date`** (`YYYY-MM-DD`).

### 3.0 `POST /v1/subscriptions/analyze` → `SubscriptionDetectRequest`

| AI field | Source |
|----------|--------|
| `userId` | JWT subject (string) |
| `transactions` | mapped `Transaction[]` (§3.1) |

### 3.1 `transactions` → AI `Transaction`

| MongoDB | AI | Conversion |
|---------|-----|------------|
| `_id` | `transaction_id` | hex string |
| `date` | `tx_date` | LocalDate |
| `amount` | `amount` | Decimal128 → float (> 0) |
| `type` `expense` | `tx_type` `debit` | enum |
| `type` `income` | `tx_type` `credit` | enum |
| `merchant` | `merchant_name` | |
| `notes` | `description` | default `""` |
| `category` | `category` | |
| `users.preferences.currency` | `currency` | default `"USD"` |

### 3.2 AI `DetectedSubscription` → `subscriptions`

| AI | MongoDB | Notes |
|----|---------|--------|
| `canonical_merchant` | `name` | |
| `service_category` | `category` | |
| `average_amount` | `amount` | → Decimal128 scale 2 |
| `cadence` | `billingCycle` | same enum set |
| `next_renewal_date` | `nextRenewalDate` | |
| `last_charged_date` | `lastChargedDate` | |
| `confidence` | `confidence` | double |
| `forgotten_risk` | → `status` | see DATA-MODEL status table |
| `duplicate_groups[].merchants` | `status=duplicate`, `duplicateOf` | resolve `duplicateOfId` when peer doc exists |
| — | `aiInsight` | backend-composed text |
| matched txs | `sourceTransactionIds` | ObjectId[] |

AI also returns `annualized_cost`, `occurrences`, `matched_merchants` — **not persisted** unless added later; use for insight text only.

### 3.3 Budget recommend — `DebtItem` / `SavingsGoal`

| MongoDB `debts` | AI `DebtItem` |
|-----------------|---------------|
| `name` | `name` |
| `balance` | `balance` (float) |
| `interestRate` | `apr_pct` (float; default `0` if null) |
| `minimumPayment` | `minimum_payment` (float; default `0` if null) |

| MongoDB `financial_goals` | AI `SavingsGoal` |
|---------------------------|------------------|
| `title` | `name` |
| `targetAmount` | `target_amount` |
| `currentAmount` | `current_amount` |
| from `deadline` | `target_months` | max(1, months until deadline); default `12` if no deadline |

### 3.4 Assistant — complete AI request

**Public:** `POST /api/v1/assistant/messages` `{ "message", "sessionId?" }`  
**Internal:** `POST /v1/assistant/chat` with full `AssistantChatRequest`:

| Field | Required | Source |
|-------|----------|--------|
| `userId` | O | JWT |
| `message` or `question` | one required | user text |
| `context` | O | optional summaries |
| `transactions` | O | §3.1 maps |
| `monthly_income` | O | `users.monthlyIncomeTarget` → float |
| `debts` | O | §3.3 |
| `goals` | O | §3.3 |

**Response → MongoDB:**

| AI `AssistantChatResponse` | MongoDB |
|----------------------------|---------|
| `answer` | `content` |
| `used_llm` | `usedLlm` |
| (optional derived) | `highlights` |
| `disclaimer` | not stored (or append in UI) |

---

## 4. Subscription refresh (no budget double-count)

1. Frontend: `POST /api/v1/subscriptions/refresh`
2. Backend → AI `POST /v1/subscriptions/analyze`
3. Upsert/merge `subscriptions` documents only
4. **Do not** mutate `budgets.spent` here unless expense transactions also changed

---

## 5. Version

**Contract version:** **2.1** (DATA-MODEL v2.1). Breaking changes require a version bump and coordinated backend/frontend review.
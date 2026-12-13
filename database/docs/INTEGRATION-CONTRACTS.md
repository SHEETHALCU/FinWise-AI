# Integration contracts (final)

Maps **MongoDB canonical fields** (DATA-MODEL v2) to:

- **React frontend** (`frontend/src/services/apiClient.js`, `mockData.js`) via **public backend** `/api/v1/*`
- **Python AI Engine** (`ai-engine/app/schemas.py`) via **backend-only** HTTP calls (never from the browser)

---

## Endpoint boundaries

| Consumer | Calls | Examples |
|----------|--------|----------|
| Frontend | **Backend only** | `GET /api/v1/transactions`, `POST /api/v1/assistant/messages` |
| Backend | **AI Engine** (internal) | `POST /v1/subscriptions/analyze`, `POST /v1/assistant/chat` |
| AI Engine | Does **not** call MongoDB | — |

Base URLs: `VITE_API_BASE_URL` (frontend) · `AI_ENGINE_BASE_URL` (backend).

---

## 1. REST DTO conventions (all resources)

| Rule | Backend |
|------|---------|
| Document `_id` | Expose as JSON string `id` |
| `userId` | Omit on responses; set from JWT on writes; never trust client `userId` on create |
| Money in JSON | Number or string with 2 decimals (Jackson `BigDecimal` serialization); persist as **Decimal128** |
| Calendar dates in JSON | `YYYY-MM-DD` |
| Instants in JSON | ISO-8601 UTC `...Z` |

---

## 2. Frontend ↔ MongoDB (by collection)

### `users`

| MongoDB field | API / frontend field | Notes |
|---------------|----------------------|--------|
| `_id` | `id` | string |
| `email` | `email` | |
| `name` | `name` | |
| `monthlyIncomeTarget` | `monthlyIncomeTarget` | same |
| `role` | `role` | e.g. `Personal Plan` |
| `preferences.currency` | `settings.currency` | nested in GET `/users/me` |
| `preferences.renewalAlerts` | `settings.renewalAlerts` | |
| `preferences.renewalAlertDays` | `settings.renewalAlertDays` | |
| `preferences.budgetAlerts` | `settings.budgetAlerts` | |
| `preferences.aiWeeklyDigest` | `settings.aiWeeklyDigest` | |
| `passwordHash` | — | never exposed |

### `transactions`

| MongoDB | API / frontend | Notes |
|---------|----------------|--------|
| `_id` | `id` | |
| `merchant` | `merchant` | |
| `notes` | `notes` | was “description” in early drafts |
| `category` | `category` | |
| `type` | `type` | `income` \| `expense` |
| `amount` | `amount` | |
| `date` | `date` | `YYYY-MM-DD` |

### `subscriptions`

| MongoDB | API / frontend | Notes |
|---------|----------------|--------|
| `_id` | `id` | |
| `name` | `name` | |
| `category` | `category` | |
| `amount` | `amount` | |
| `billingCycle` | `billingCycle` | `weekly` \| `biweekly` \| `monthly` \| `quarterly` \| `yearly` |
| `nextRenewalDate` | `nextRenewalDate` | `YYYY-MM-DD` |
| `lastChargedDate` | `lastChargedDate` | optional |
| `status` | `status` | `active` \| `unused` \| `duplicate` \| `cancelled` |
| `duplicateOf` | `duplicateOf` | optional string (peer plan name) |
| `confidence` | `confidence` | |
| `lastUsedDaysAgo` | `lastUsedDaysAgo` | optional int |
| `aiInsight` | `aiInsight` | optional |

### `budgets`

| MongoDB | API / frontend | Notes |
|---------|----------------|--------|
| `_id` | `id` | |
| `category` | `category` | |
| `limitAmount` | `limit` | API alias |
| `spent` | `spent` | denormalized; backend refreshes from transactions |
| `periodKey` | — | internal `YYYY-MM` |
| `period` | `period` | display e.g. `December 2026` (API) |

### `debts`

| MongoDB | API / frontend | Notes |
|---------|----------------|--------|
| `_id` | `id` | |
| `name` | `name` | |
| `lender` | `lender` | |
| `principal` | `originalAmount` | API alias |
| `balance` | `balance` | |
| `interestRate` | `apr` | API alias |
| `minimumPayment` | `minimumPayment` | |
| `dueDate` | `dueDate` | |

### `financial_goals`

| MongoDB | API / frontend | Notes |
|---------|----------------|--------|
| `_id` | `id` | |
| `title` | `name` | API alias |
| `targetAmount` | `targetAmount` | |
| `currentAmount` | `currentAmount` | |
| `deadline` | `targetDate` | API alias |
| `monthlyContribution` | `monthlyContribution` | |

### `assistant_messages`

| MongoDB | API / frontend | Notes |
|---------|----------------|--------|
| `_id` | `id` | |
| `role` | `role` | `user` \| `assistant` |
| `content` | `content` | |
| `createdAt` | `timestamp` | API alias |
| `highlights` | `highlights` | string array; assistant only |
| `usedLlm` | `usedLlm` | assistant only; from AI `used_llm` |

---

## 3. MongoDB ↔ AI Engine

### 3.0 Subscription analyze — `SubscriptionDetectRequest`

**Backend internal:** `POST /v1/subscriptions/analyze`

| JSON field | Type | Source |
|------------|------|--------|
| `userId` | string | JWT subject |
| `transactions` | `Transaction[]` | user’s `transactions` collection (map per §3.1) |

Backend merges `SubscriptionDetectResponse.subscriptions` and `duplicate_groups` into `subscriptions` documents (`status`, `duplicateOf`, `aiInsight`, dates, amounts as Decimal128).

### 3.1 Transaction → `Transaction` (Pydantic)

| MongoDB `transactions` | AI `Transaction` | Conversion |
|------------------------|----------------|------------|
| `_id` | `transaction_id` | `toHexString()` |
| `date` | `tx_date` | `LocalDate` |
| `amount` | `amount` | `BigDecimal` → `double` at boundary |
| `type` `income` | `tx_type` `credit` | enum map |
| `type` `expense` | `tx_type` `debit` | enum map |
| `merchant` | `merchant_name` | |
| `notes` | `description` | default `""` |
| `category` | `category` | |
| — | `currency` | `"USD"` |

### 3.2 AI `DetectedSubscription` → `subscriptions`

| AI field | MongoDB field | Conversion |
|----------|---------------|------------|
| `canonical_merchant` | `name` | |
| `service_category` | `category` | |
| `average_amount` | `amount` | → Decimal128 |
| `cadence` | `billingCycle` | same enum set |
| `next_renewal_date` | `nextRenewalDate` | LocalDate |
| `last_charged_date` | `lastChargedDate` | LocalDate |
| `confidence` | `confidence` | |
| `forgotten_risk` `high`/`medium` | `status` | → `unused` if high/medium else `active` |
| duplicate logic | `status` | → `duplicate` + `duplicateOf` |
| — | `aiInsight` | optional generated text |

### 3.3 Debt / goal → AI budget request

| MongoDB `debts` | AI `DebtItem` |
|-----------------|---------------|
| `name` | `name` |
| `balance` | `balance` |
| `interestRate` | `apr_pct` |
| `minimumPayment` | `minimum_payment` |

| MongoDB `financial_goals` | AI `SavingsGoal` |
|---------------------------|------------------|
| `title` | `name` |
| `targetAmount` | `target_amount` |
| `currentAmount` | `current_amount` |
| derive from deadline | `target_months` | backend calculates |

### 3.4 Assistant — backend → AI Engine

**Backend public (browser):** `POST /api/v1/assistant/messages`

```json
{ "message": "What should I cut this month?" }
```

**Backend internal (AI Engine only):** `POST /v1/assistant/chat`  
(Implementation may also expose `POST /api/v1/assistant/chat` on the AI service — still **not** called from the frontend.)

**Full `AssistantChatRequest` (Pydantic) — backend must assemble:**

| JSON field | Type | Required | Source |
|------------|------|----------|--------|
| `userId` | string | O | JWT subject (hex or subject id) |
| `message` | string | O* | user text (*one of `message` or `question`) |
| `question` | string | O* | duplicate alias for older clients |
| `context` | object | O | optional: subscription summary, budget alerts |
| `transactions` | `Transaction[]` | O (default `[]`) | map from `transactions` collection |
| `monthly_income` | number | O | `users.monthlyIncomeTarget` or income rollup |
| `debts` | `DebtItem[]` | O | map from `debts` |
| `goals` | `SavingsGoal[]` | O | map from `financial_goals` |

Each nested **`Transaction`** for AI:

```json
{
  "transaction_id": "<transactions._id hex>",
  "tx_date": "2025-12-01",
  "amount": 9.99,
  "currency": "USD",
  "merchant_name": "StreamFlix",
  "description": "<transactions.notes or \"\">",
  "tx_type": "debit",
  "category": "subscriptions"
}
```

Each nested **`DebtItem`:**

```json
{
  "name": "Student loan",
  "balance": 8500.0,
  "apr_pct": 5.2,
  "minimum_payment": 145.0
}
```

Each nested **`SavingsGoal`:**

```json
{
  "name": "Emergency fund",
  "target_amount": 5000.0,
  "current_amount": 1200.0,
  "target_months": 12
}
```

(`target_months`: backend derives from `deadline` and current date when possible.)

**Example assembled payload (minimal):**

```json
{
  "userId": "674a1b2c3d4e5f6789012345",
  "message": "What subscriptions should I review?",
  "monthly_income": 5200.0,
  "transactions": [],
  "debts": [],
  "goals": [],
  "context": { "renewalAlertsEnabled": true }
}
```

**AI response → persist assistant message:**

| AI `AssistantChatResponse` | MongoDB `assistant_messages` |
|----------------------------|------------------------------|
| `answer` | `content` |
| `used_llm` | `usedLlm` |
| derived bullets | `highlights` | optional parse or separate summary step |

---

## 4. Subscription refresh flow

1. Frontend: `POST /api/v1/subscriptions/refresh`
2. Backend loads transactions → `POST /v1/subscriptions/analyze` with `{ userId, transactions }`
3. Backend merges AI results into `subscriptions` documents (status, duplicateOf, aiInsight, etc.)
4. Backend updates `budgets.spent` for subscription category where applicable

---

## 5. Version

**Contract version:** 2.0 (matches DATA-MODEL v2.0). Breaking changes require version bump + coordinated PR across backend and frontend.
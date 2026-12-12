# Backend integration – MongoDB and AI engine

Member 2 (Spring Boot + **Spring Data MongoDB**) maps between **stored documents** (this repo) and **AI payloads** (`ai-engine/app/schemas.py`).

The AI service does **not** read MongoDB directly.

Implementation details: [SPRING-DATA-MONGODB.md](./SPRING-DATA-MONGODB.md).

---

## Transaction shape

| MongoDB `transactions` | AI `Transaction` (Pydantic) | Mapping notes |
|-------------------------|----------------------------|---------------|
| `_id` | `transaction_id` | Use `String(_id)` when calling AI |
| `date` | `tx_date` | Same calendar date |
| `amount` | `amount` | Positive in both |
| `type`: `income` \| `expense` | `tx_type`: `credit` \| `debit` | `income` → `credit`, `expense` → `debit` |
| `description` + merchant | `merchant_name`, `description` | Split or duplicate: use description for both if no separate merchant |
| `category` | `category` | Align category strings with AI categorizer labels where possible |
| — | `currency` | Default `USD` in adapter if not stored in v1 |

---

## Subscription AI output → MongoDB `subscriptions`

When persisting `POST /v1/subscriptions/analyze` (or `/api/v1/subscriptions/detect`) results:

| AI `DetectedSubscription` | MongoDB `subscriptions` |
|----------------------------|-------------------------|
| `canonical_merchant` | `name` |
| `average_amount` | `amount` |
| `cadence` | `billingCycle` |
| `next_renewal_date` | `nextRenewal` |
| `confidence` | `confidence` |
| `forgotten_risk` high/medium | `status` → consider `forgotten` if high |
| matched transaction ids | `sourceTransactionIds` |

---

## Assistant

- AI: `POST /v1/assistant/chat` — fields `message` or `question`, optional `userId`, `context`.
- Backend stores turns in `assistant_sessions` / `assistant_messages` per [DATA-MODEL.md](./DATA-MODEL.md).

---

**Action:** Member 3 confirms AI field names in `ai-engine/app/schemas.py`. Money/date rules: [DATA-MODEL.md](./DATA-MODEL.md) v1.1 + [SPRING-DATA-MONGODB.md](./SPRING-DATA-MONGODB.md).
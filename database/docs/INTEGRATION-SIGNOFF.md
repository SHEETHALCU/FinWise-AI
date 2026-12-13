# Backend + AI integration sign-off (PR #5)

**Schema version:** DATA-MODEL **v2.1** · **Contracts:** INTEGRATION-CONTRACTS **v2.1**  
**Sources of truth:** this file + [DATA-MODEL.md](./DATA-MODEL.md) + [INTEGRATION-CONTRACTS.md](./INTEGRATION-CONTRACTS.md) + `ai-engine/app/schemas.py`  
**No redesign:** eight collections unchanged.

Member 4 verification against live AI schemas and Spring conventions is below. Member 2 / Member 3 acknowledge by approving PR #5.

---

## Collections (names locked)

| MongoDB collection | Spring `@Document` | `userId` |
|--------------------|--------------------|----------|
| `users` | `UserDocument` | n/a (root) |
| `transactions` | `TransactionDocument` | ObjectId **R** |
| `subscriptions` | `SubscriptionDocument` | ObjectId **R** |
| `budgets` | `BudgetDocument` | ObjectId **R** |
| `debts` | `DebtDocument` | ObjectId **R** |
| `financial_goals` | `FinancialGoalDocument` | ObjectId **R** |
| `assistant_sessions` | `AssistantSessionDocument` | ObjectId **R** |
| `assistant_messages` | `AssistantMessageDocument` | ObjectId **R** |

---

## ID formats

| Context | Format |
|---------|--------|
| MongoDB `_id`, `userId`, `sessionId`, `sourceTransactionIds[]`, `duplicateOfId` | **ObjectId** |
| Public REST JSON `id` / ref ids | **24-char hex string** |
| AI `transaction_id`, `userId` | **string** (hex) |

---

## Dates

| Field kind | Mongo / Java | JSON / AI |
|------------|--------------|-----------|
| Financial (`date`, renewals, `dueDate`, `deadline`) | Date @ UTC midnight / `LocalDate` | `YYYY-MM-DD` / Python `date` |
| Audit / message time | UTC `Instant` | ISO-8601 `...Z` |

---

## Money

| Rule | Detail |
|------|--------|
| BSON | **Decimal128** for all monetary fields |
| Java | `BigDecimal` + `spring.data.mongodb.representation.big-decimal: decimal128` |
| AI boundary | `float` (Pydantic) at HTTP only — never store float money in Mongo |

---

## AI enum / field mappings (verified vs `schemas.py`)

### Transaction → AI `Transaction`

| Mongo | AI | Notes |
|-------|-----|--------|
| `_id` hex | `transaction_id` | |
| `date` | `tx_date` | |
| `amount` | `amount` | Decimal128 → float |
| `expense` | `tx_type=debit` | |
| `income` | `tx_type=credit` | |
| `merchant` | `merchant_name` | |
| `notes` | `description` | default `""` |
| `category` | `category` | |
| preferences.currency | `currency` | default `USD` |

### Subscriptions ↔ AI `DetectedSubscription`

| AI | Mongo |
|----|--------|
| `canonical_merchant` | `name` |
| `service_category` | `category` |
| `average_amount` | `amount` (Decimal128) |
| `cadence` weekly\|biweekly\|monthly\|quarterly\|yearly | `billingCycle` **same set** |
| `next_renewal_date` / `last_charged_date` | `nextRenewalDate` / `lastChargedDate` |
| `confidence` | `confidence` (double) |
| `forgotten_risk` + duplicate groups | → `status` `unused`/`duplicate`/`active`; user cancel → `cancelled` |

### Debts / goals ↔ AI budget/assistant payloads

| Mongo | AI |
|-------|-----|
| `debts.name` | `DebtItem.name` |
| `debts.balance` | `DebtItem.balance` |
| `debts.interestRate` | `DebtItem.apr_pct` |
| `debts.minimumPayment` | `DebtItem.minimum_payment` |
| `financial_goals.title` | `SavingsGoal.name` |
| `targetAmount` / `currentAmount` | `target_amount` / `current_amount` |
| from `deadline` | `target_months` |

### Assistant

| Public backend | AI Engine |
|----------------|-----------|
| `POST /api/v1/assistant/messages` | `POST /v1/assistant/chat` (+ `/api/v1/assistant/chat` alias on AI) |
| Body `{ message, sessionId? }` | Full `AssistantChatRequest` assembled by backend |
| Persist `answer` → `content`, `used_llm` → `usedLlm` | |

Subscription detect: backend calls `POST /v1/subscriptions/analyze` (AI also aliases `/api/v1/subscriptions/detect`).

---

## Behavioral contracts (backend must implement)

1. Email: trim + lowercase; unique index `users_email_unique`
2. Assistant: session 1→N messages; create or continue sessions (DATA-MODEL §A)
3. Budget `spent`: recompute from **expense** txs only; no double-count; refresh does not inflate spent (§B)
4. `users.role` = auth (`user`\|`admin`); `users.plan` = product tier (not the same)

---

## Sign-off

| Role | Confirms | Status |
|------|----------|--------|
| Member 4 (database) | Collections, indexes, seeds, Decimal128, email unique, contracts match `schemas.py` | **Verified** |
| Member 2 (backend) | Spring Boot is sole API; will implement from DATA-MODEL / SPRING-DATA-MONGODB / INTEGRATION-CONTRACTS | **Approve PR #5** |
| Member 3 (AI) | Endpoint + Pydantic field names match this mapping | **Approve PR #5** |

**Stack decision:** Spring Boot 4.2 only (see `docs/technology-alignment.md` — closed).  
**Schema:** eight collections unchanged; no field renames.  
**Indexes / seed:** see [FINAL-CHECKS.md](../FINAL-CHECKS.md).
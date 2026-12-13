# Final checks (2026-12-13)

## 1. Spring Boot + Spring Data MongoDB

- `database/` docs specify Spring Boot / Spring Data MongoDB / `@Document` only.
- No Mongoose/Express implementation instructions under `database/`.
- Repo docs (`technology-alignment`, `task-allocation`, `integration-guide`) align with Spring Boot 4.2 + Spring Data MongoDB.

## 2. Index + seed scripts (executed)

Ran against Docker `mongo:7` (`finwise-mongo-check`):

```text
FinWise indexes (v2.1) applied on database: finwise
FinWise seed (v2.1) complete for demo@finwise.local
```

Verified: 8 collections populated; `amount` BSON `Decimal128`; budget `spent` `9.99`; email lowercase; unique email index `users_email_unique`; `role=user`, `plan=Personal Plan`.

## 3. AI Engine contract match

`INTEGRATION-CONTRACTS.md` v2.1 matches `ai-engine/app/schemas.py`:

- Transaction → `transaction_id`, `tx_date`, `merchant_name`, `description`, `tx_type` debit/credit
- Subscriptions → `cadence` ↔ `billingCycle` (same enum set)
- Debts → `apr_pct`, `minimum_payment`; goals → `target_amount` / `current_amount` / `target_months`
- Assistant → `message`/`question`, `used_llm` ↔ `usedLlm`
- Endpoints: `/v1/subscriptions/analyze`, `/v1/assistant/chat` (backend-only)

**Working contract for backend:** DATA-MODEL v2.1 + INTEGRATION-CONTRACTS v2.1.
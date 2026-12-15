# Integration smoke test (Member 4)

Run **after** backend connects to MongoDB (`GET /api/v1/health` reports DB ok).

## Prerequisites

- `MONGODB_URI` set in backend `.env`
- Backend + mongo running (local or `docker compose`)

## Manual checklist

| # | Step | Expected |
|---|------|----------|
| 1 | Register user | Document in `users`; unique email enforced |
| 2 | Login | Token returned |
| 3 | `POST /api/v1/transactions` (expense) | Row in `transactions`; matching budget `spent` recomputed |
| 4 | Update/delete/recategorize expense | Old and new budget keys recomputed; no double-count |
| 5 | `GET /api/v1/transactions` | Only current user’s data |
| 6 | `POST /api/v1/subscriptions/refresh` (when AI wired) | `subscriptions` updated; **`spent` unchanged** unless txs changed |
| 7 | `GET /api/v1/subscriptions` | List for user |
| 8 | `POST /api/v1/assistant/messages` (no sessionId) | Session created or latest reused; user + assistant messages |
| 9 | `POST /api/v1/assistant/sessions` then message | Messages attach to that session only |
| 10 | Compass: money types | Amounts are Decimal128; emails lowercase |

## Regression

- Duplicate email (any casing) register → 409
- Second user cannot read first user’s transactions (API + DB)
- Orphan `assistant_messages` without valid `sessionId` → none

Log failures as GitHub Issues with label `integration`.
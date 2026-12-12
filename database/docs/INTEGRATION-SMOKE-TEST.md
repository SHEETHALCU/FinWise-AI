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
| 3 | `POST /api/v1/transactions` (expense) | Row in `transactions` with correct `userId` |
| 4 | `GET /api/v1/transactions` | Only current user’s data |
| 5 | `POST /api/v1/subscriptions/refresh` (when AI wired) | `subscriptions` updated or job started |
| 6 | `GET /api/v1/subscriptions` | List for user |
| 7 | `POST /api/v1/assistant/messages` | `assistant_sessions` + `assistant_messages` written |
| 8 | Compass / mongosh: count docs per collection | No orphan docs without `userId` |

## Regression

- Duplicate email register → error
- Second user cannot read first user’s transactions (API + DB)

Log failures as GitHub Issues with label `integration`.
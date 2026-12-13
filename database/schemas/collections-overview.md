# Collection quick reference

Full specification (v2.1): [../docs/DATA-MODEL.md](../docs/DATA-MODEL.md)

| Collection | Purpose |
|------------|---------|
| `users` | Login and profile |
| `transactions` | Income and expenses |
| `subscriptions` | Recurring services (manual + AI) |
| `budgets` | Monthly category limits |
| `debts` | Loans / balances |
| `financial_goals` | Savings targets |
| `assistant_sessions` | Chat threads |
| `assistant_messages` | Messages per session |

Each file below mirrors one collection for PR reviews.

- Field tables live in `docs/DATA-MODEL.md` (single source of truth).
- Backend `@Document` classes should match names and types there (see `docs/SPRING-DATA-MONGODB.md`).
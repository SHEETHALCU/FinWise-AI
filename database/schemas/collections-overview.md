# Collection quick reference

**Contract version:** DATA-MODEL **v2.1**  
Full specification: [../docs/DATA-MODEL.md](../docs/DATA-MODEL.md) · Integration: [../docs/INTEGRATION-CONTRACTS.md](../docs/INTEGRATION-CONTRACTS.md)

| Collection | `userId` | Money (Decimal128) | Schema file |
|------------|----------|--------------------|-------------|
| `users` | — (root) | `monthlyIncomeTarget` | [users.md](./users.md) |
| `transactions` | required | `amount` | [transactions.md](./transactions.md) |
| `subscriptions` | required | `amount` | [subscriptions.md](./subscriptions.md) |
| `budgets` | required | `limitAmount`, `spent` | [budgets.md](./budgets.md) |
| `debts` | required | `principal`, `balance`, `interestRate`, `minimumPayment` | [debts.md](./debts.md) |
| `financial_goals` | required | `targetAmount`, `currentAmount`, `monthlyContribution` | [financial_goals.md](./financial_goals.md) |
| `assistant_sessions` | required | — | [assistant_sessions.md](./assistant_sessions.md) |
| `assistant_messages` | required | — | [assistant_messages.md](./assistant_messages.md) |

Backend `@Document` classes must match [SPRING-DATA-MONGODB.md](../docs/SPRING-DATA-MONGODB.md).

**Apply locally:**

```powershell
mongosh "mongodb://localhost:27017/finwise" database/indexes/create-indexes.mongodb.js
mongosh "mongodb://localhost:27017/finwise" database/seeds/seed-finwise.mongodb.js
```
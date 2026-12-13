# Collection: `financial_goals`

Canonical: [DATA-MODEL.md](../docs/DATA-MODEL.md) §6

| Field | BSON | R/O |
|-------|------|-----|
| `_id` | ObjectId | R |
| `userId` | ObjectId | R |
| `title` | string | R (API `name`; AI `SavingsGoal.name`) |
| `targetAmount` | Decimal128 | R |
| `currentAmount` | Decimal128 | R |
| `monthlyContribution` | Decimal128 | O |
| `deadline` | Date (LocalDate) | O (API `targetDate`) |
| `createdAt` / `updatedAt` | Date (Instant) | R |

**Index:** `{ userId: 1 }`
# Collection: `debts`

Canonical: [DATA-MODEL.md](../docs/DATA-MODEL.md) §5

| Field | BSON | R/O |
|-------|------|-----|
| `_id` | ObjectId | R |
| `userId` | ObjectId | R |
| `name` | string | R |
| `lender` | string | O |
| `principal` | Decimal128 | R (API `originalAmount`) |
| `balance` | Decimal128 | R |
| `interestRate` | Decimal128 | O (API `apr`; AI `apr_pct`) |
| `minimumPayment` | Decimal128 | O (AI `minimum_payment`) |
| `dueDate` | Date (LocalDate) | O |
| `createdAt` / `updatedAt` | Date (Instant) | R |

**Index:** `{ userId: 1 }`
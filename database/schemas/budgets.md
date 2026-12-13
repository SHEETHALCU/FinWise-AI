# Collection: `budgets`

Canonical: [DATA-MODEL.md](../docs/DATA-MODEL.md) §4 + §B

| Field | BSON | R/O |
|-------|------|-----|
| `_id` | ObjectId | R |
| `userId` | ObjectId | R |
| `category` | string | R |
| `limitAmount` | Decimal128 | R (API `limit`) |
| `spent` | Decimal128 | R (denormalized) |
| `periodKey` | string | R (`YYYY-MM`) |
| `period` | string | O (display) |
| `createdAt` / `updatedAt` | Date (Instant) | R |

**Indexes:** unique `{ userId, category, periodKey }`, `{ userId, periodKey }`

**`spent` formula:** sum of `transactions.amount` where `type=expense`, same `userId`/`category`, and date year-month = `periodKey`. Recompute on transaction writes — never incremental double-add; subscription refresh does not change `spent`.
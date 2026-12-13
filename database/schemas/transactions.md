# Collection: `transactions`

Canonical: [DATA-MODEL.md](../docs/DATA-MODEL.md) §2

| Field | BSON | R/O |
|-------|------|-----|
| `_id` | ObjectId | R |
| `userId` | ObjectId | R |
| `merchant` | string | R |
| `notes` | string | O |
| `category` | string | R |
| `type` | string | R (`income` \| `expense`) |
| `amount` | Decimal128 | R |
| `date` | Date (LocalDate @ UTC midnight) | R |
| `createdAt` / `updatedAt` | Date (Instant) | R |

**Indexes:** `{ userId, date }`, `{ userId, category }`, `{ userId, category, date }`  
**Budget impact:** expense create/update/delete/recategorize → recompute `budgets.spent` (DATA-MODEL §B).
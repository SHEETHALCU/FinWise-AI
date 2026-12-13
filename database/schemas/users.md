# Collection: `users`

Canonical: [DATA-MODEL.md](../docs/DATA-MODEL.md) §1

| Field | BSON | R/O |
|-------|------|-----|
| `_id` | ObjectId | R |
| `email` | string | R (normalized lowercase; unique) |
| `passwordHash` | string | R |
| `name` | string | R |
| `role` | string | R (`user` \| `admin`) |
| `plan` | string | O (e.g. `Personal Plan`) |
| `monthlyIncomeTarget` | Decimal128 | O |
| `preferences` | object | O |
| `createdAt` / `updatedAt` | Date (Instant) | R |

**Index:** unique `{ email: 1 }`  
**Note:** No `userId` — this is the user root document.
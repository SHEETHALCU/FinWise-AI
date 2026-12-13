# Collection: `subscriptions`

Canonical: [DATA-MODEL.md](../docs/DATA-MODEL.md) §3

| Field | BSON | R/O |
|-------|------|-----|
| `_id` | ObjectId | R |
| `userId` | ObjectId | R |
| `name` | string | R |
| `category` | string | O |
| `amount` | Decimal128 | R |
| `billingCycle` | string | R (`weekly` \| `biweekly` \| `monthly` \| `quarterly` \| `yearly`) |
| `nextRenewalDate` / `lastChargedDate` | Date (LocalDate) | O |
| `status` | string | R (`active` \| `unused` \| `duplicate` \| `cancelled`) |
| `duplicateOf` | string | O (peer name) |
| `duplicateOfId` | ObjectId | O (peer `_id`) |
| `confidence` | double | O |
| `lastUsedDaysAgo` | int | O |
| `aiInsight` | string | O |
| `sourceTransactionIds` | ObjectId[] | O |
| `createdAt` / `updatedAt` | Date (Instant) | R |

**Indexes:** `{ userId, status }`, `{ userId, nextRenewalDate }`, sparse `{ userId, duplicateOfId }`  
**AI:** maps from `DetectedSubscription` / duplicate groups — see [INTEGRATION-CONTRACTS.md](../docs/INTEGRATION-CONTRACTS.md).
# Collection: `assistant_sessions`

Canonical: [DATA-MODEL.md](../docs/DATA-MODEL.md) §7 + §A

| Field | BSON | R/O |
|-------|------|-----|
| `_id` | ObjectId | R |
| `userId` | ObjectId | R |
| `title` | string | O |
| `createdAt` / `updatedAt` | Date (Instant) | R |

**Index:** `{ userId: 1, updatedAt: -1 }`

**Lifecycle:** create via `POST /api/v1/assistant/sessions`, or implicitly on first `POST /api/v1/assistant/messages` without `sessionId` (reuse latest, else create). Deleting a session deletes its messages.
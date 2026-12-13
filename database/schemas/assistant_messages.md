# Collection: `assistant_messages`

Canonical: [DATA-MODEL.md](../docs/DATA-MODEL.md) §8 + §A

| Field | BSON | R/O |
|-------|------|-----|
| `_id` | ObjectId | R |
| `userId` | ObjectId | R (must match session owner) |
| `sessionId` | ObjectId | R → `assistant_sessions._id` |
| `role` | string | R (`user` \| `assistant`) |
| `content` | string | R |
| `highlights` | string[] | O (assistant) |
| `usedLlm` | bool | O (from AI `used_llm`) |
| `createdAt` | Date (Instant) | R (API `timestamp`) |

**Index:** `{ userId: 1, sessionId: 1, createdAt: 1 }`  
**Continue chat:** send with existing `sessionId`. **New chat:** new session, then messages.
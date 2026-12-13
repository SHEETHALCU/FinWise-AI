# Backend integration – MongoDB and AI engine

Canonical mappings live in **[INTEGRATION-CONTRACTS.md](./INTEGRATION-CONTRACTS.md)** (v2.0).

Quick summary:

- **Frontend** talks only to **Spring Boot** `/api/v1/*`.
- **Backend** maps MongoDB ↔ JSON DTOs ↔ **AI Engine** `/v1/*` and `/api/v1/*` (internal).
- Money: **Decimal128** / **BigDecimal**, `HALF_UP` scale 2 at boundaries.
- Assistant: backend builds full `AssistantChatRequest` before calling AI.

Implementation: [SPRING-DATA-MONGODB.md](./SPRING-DATA-MONGODB.md) · Schema: [DATA-MODEL.md](./DATA-MODEL.md).
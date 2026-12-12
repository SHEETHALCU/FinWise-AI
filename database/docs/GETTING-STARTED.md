# Member 4 – Database: start here

Work on Git branch **`feature/database`** (see [Contribution.md](../../Contribution.md) and [TEAM-WORKFLOW.md](./TEAM-WORKFLOW.md)).

Read this file first, then [DATA-MODEL.md](./DATA-MODEL.md).

---

## Your first step (do this today)

1. **Read** (30–45 min)
   - [DATA-MODEL.md](./DATA-MODEL.md) — collections, fields, sample documents.
   - [TEAM-WORKFLOW.md](./TEAM-WORKFLOW.md) — branch name and merge order.
   - Repo: [docs/integration-guide.md](../../docs/integration-guide.md) — database merges **before** backend.

2. **Install tools**
   - [MongoDB Community Server](https://www.mongodb.com/try/download/community) **or** Docker Desktop.
   - [MongoDB Compass](https://www.mongodb.com/products/compass) (optional GUI).

3. **Try Mongo locally** (15 min)

   ```powershell
   mongosh "mongodb://localhost:27017/finwise"
   ```

   In `mongosh`:

   ```javascript
   db.users.insertOne({ email: "demo@finwise.local", name: "Demo User", passwordHash: "PLACEHOLDER", createdAt: new Date() })
   db.users.find()
   ```

4. **Apply indexes** (from repo root)

   ```powershell
   mongosh "mongodb://localhost:27017/finwise" database/indexes/create-indexes.mongodb.js
   ```

5. **Share the model with Member 2** — point them to `database/docs/DATA-MODEL.md` or open a GitHub Issue: “Database model ready for Mongoose implementation.”

**Phase 2 complete when:** model doc exists, indexes listed/applied, seeds exist, team agrees on field names.

---

## What you own vs Member 2

| You (database / integration) | Member 2 (backend) |
|------------------------------|--------------------|
| Collection design, ER diagram, indexes, seeds, Docker `mongo` | Mongoose models in `backend/`, REST APIs, `mongoose.connect()` |
| `database/` folder | Implements your spec in code |
| [INTEGRATION-SMOKE-TEST.md](./INTEGRATION-SMOKE-TEST.md) | `GET /api/v1/health` with DB status |
| `docker/docker-compose.yml` (mongo + later full stack) | Backend service in compose |

---

## What to learn (in order)

| Order | Topic | Why |
|-------|--------|-----|
| 1 | MongoDB documents & collections | FinWise stores JSON-like documents |
| 2 | `mongosh` basic CRUD | Verify data locally |
| 3 | Indexes (`userId`, unique `email`) | Fast, secure queries |
| 4 | Mongoose basics (schemas, models) | Review backend pull requests |
| 5 | Docker Compose (`mongo` service) | Same DB for whole team |
| 6 | Team Git workflow | [Contribution.md](../../Contribution.md) |

Free course: [MongoDB University – MongoDB Basics](https://learn.mongodb.com/).

---

## Environment variable (team standard)

Root [.env.example](../../.env.example):

```bash
MONGODB_URI=mongodb://localhost:27017/finwise
```

Copy to `.env` locally only; never commit `.env`.

---

**Confirm with team:** MongoDB only; Member 2 uses Mongoose; amount/date types per [DATA-MODEL.md](./DATA-MODEL.md).
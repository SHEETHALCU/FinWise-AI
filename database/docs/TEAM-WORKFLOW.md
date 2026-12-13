# Database module – team workflow

This file is **documentation only** (no personal Git instructions). Use your team’s agreed process to publish changes.

---

## Branch

| Item | Value |
|------|--------|
| Module branch | `feature/database` |
| Folder | `database/` (entire tree) |
| Policy | [Contribution.md](../../Contribution.md) |

All database design, indexes, seeds, and integration notes for Member 4 live on this branch until merged to `main`.

---

## Merge order (project)

From [docs/integration-guide.md](../../docs/integration-guide.md):

1. **`feature/database`** — model, indexes, seeds documented  
2. **`feature/backend`** — Spring Data MongoDB + APIs using [DATA-MODEL.md](./DATA-MODEL.md)  
3. **`feature/ai-engine`**  
4. **`feature/frontend`**

---

## What to put in a pull request (when your team opens one)

- Changes under `database/` only (unless coordinating `.env.example` or `docker/` with the team).
- Short description: collections added/changed, index changes, seed updates.
- Reviewer: **Member 2** (backend) at minimum.

---

## Phase checklist

- [ ] Phase 2: Model + ER approved by team  
- [ ] Phase 2: Indexes script reviewed and applied locally  
- [ ] Phase 4–6: Backend uses `MONGODB_URI`  
- [ ] Phase 6: Docker Compose includes `mongo`  
- [ ] Phase 7: [INTEGRATION-SMOKE-TEST.md](./INTEGRATION-SMOKE-TEST.md)  
- [ ] Phase 8: Production URI documented (secrets not in Git)  
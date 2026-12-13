# Docker (Member 4)

Local infrastructure for FinWise AI. **Phase 1:** MongoDB only. Backend / AI / frontend services can be added later.

## Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) running on Windows

## Quick start (MongoDB + indexes + seed)

From repo root in PowerShell:

```powershell
powershell -ExecutionPolicy Bypass -File .\docker\setup-mongo.ps1
```

Or manually:

```powershell
docker compose -f docker/docker-compose.yml up -d
docker cp database/indexes/create-indexes.mongodb.js finwise-mongo:/tmp/i.js
docker exec finwise-mongo mongosh "mongodb://localhost:27017/finwise" --quiet /tmp/i.js
docker cp database/seeds/seed-finwise.mongodb.js finwise-mongo:/tmp/s.js
docker exec finwise-mongo mongosh "mongodb://localhost:27017/finwise" --quiet /tmp/s.js
```

## Connection

| Client | URI |
|--------|-----|
| Backend `.env` | `MONGODB_URI=mongodb://localhost:27017/finwise` |
| MongoDB Compass | `mongodb://127.0.0.1:27017/finwise` |

Database name: **`finwise`** · Demo user: **`demo@finwise.local`**

### Compass shows no `finwise`?

Windows often has a **MongoDB Server** service also on port `27017`. Compass then connects to the empty Windows instance instead of Docker.

**Fix (PowerShell as Administrator):**

```powershell
Stop-Service MongoDB
Set-Service MongoDB -StartupType Manual
```

Then reconnect Compass to `mongodb://127.0.0.1:27017/finwise` and refresh.

## Useful commands

```powershell
docker compose -f docker/docker-compose.yml ps
docker compose -f docker/docker-compose.yml logs -f mongo
docker compose -f docker/docker-compose.yml stop
docker compose -f docker/docker-compose.yml down          # keep volume
docker compose -f docker/docker-compose.yml down -v       # wipe data
```

## Contract

Collections/indexes/seeds: `database/docs/DATA-MODEL.md` (v2.1).

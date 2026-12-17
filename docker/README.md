# Docker (Member 4)

Local infrastructure for FinWise AI: MongoDB, Spring Boot, the Python AI engine, and the React UI.

## Run the whole project

Docker Desktop must be running. Stop a local Vite server if it is using port **3000**.

```powershell
docker compose -f docker/docker-compose.yml up -d --build
```

| Service | URL |
|---------|-----|
| Frontend (mock login) | http://localhost:3000 |
| Backend health | http://localhost:4000/api/v1/health |
| AI engine health | http://localhost:8000/health |
| MongoDB | `mongodb://127.0.0.1:27017/finwise` |

Sign in with `aarav@finwise.ai` / `demo1234`. The frontend image is built with mock data. The backend image serves health and talks to Mongo; it does not yet implement login or CRUD.

```powershell
docker compose -f docker/docker-compose.yml ps
docker compose -f docker/docker-compose.yml logs -f
docker compose -f docker/docker-compose.yml down
```

## Jenkins (auto pipeline job)

```powershell
docker compose -f docker/jenkins-compose.yml up -d --build
```

| | |
|--|--|
| UI | http://localhost:8080 |
| Login | **admin** / **admin** (change after first login) |
| Job | **FinWise-CI** (created automatically from `Jenkinsfile`) |

Click **FinWise-CI** → **Build Now**. Stages: Frontend, Backend, AI Engine, Docker images, Start stack, Smoke.

Jenkins uses the host Docker socket and read-only mount `../` → `/finwise` inside the container.

GitHub shows the same idea under the **CI/CD** workflow (`.github/workflows/ci.yml`) after you push.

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

# Seed scripts

## Create local database (recommended order)

From repository root:

```powershell
mongosh "mongodb://localhost:27017/finwise" database/indexes/create-indexes.mongodb.js
mongosh "mongodb://localhost:27017/finwise" database/seeds/seed-finwise.mongodb.js
```

## Files

| File | Purpose |
|------|---------|
| [sample-data.json](./sample-data.json) | Human-readable examples |
| [seed-finwise.mongodb.js](./seed-finwise.mongodb.js) | Inserts demo user + all collection types |

Demo login email: `demo@finwise.local` (password hash is a placeholder until Spring Security BCrypt in the backend).

Re-running the seed script deletes and recreates only the demo user’s data.
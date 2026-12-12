// FinWise AI – run with: mongosh "mongodb://localhost:27017/finwise" database/indexes/create-indexes.mongodb.js

const dbName = "finwise";
const finwise = db.getSiblingDB(dbName);

finwise.users.createIndex({ email: 1 }, { unique: true, name: "users_email_unique" });

finwise.transactions.createIndex(
  { userId: 1, date: -1 },
  { name: "transactions_userId_date" }
);
finwise.transactions.createIndex(
  { userId: 1, category: 1 },
  { name: "transactions_userId_category" }
);

finwise.subscriptions.createIndex(
  { userId: 1, status: 1 },
  { name: "subscriptions_userId_status" }
);

finwise.budgets.createIndex(
  { userId: 1, category: 1, period: 1 },
  { unique: true, name: "budgets_user_category_period_unique" }
);

finwise.debts.createIndex({ userId: 1 }, { name: "debts_userId" });

finwise.financial_goals.createIndex(
  { userId: 1 },
  { name: "financial_goals_userId" }
);

finwise.assistant_sessions.createIndex(
  { userId: 1, updatedAt: -1 },
  { name: "assistant_sessions_userId_updatedAt" }
);

// List messages for a session scoped to the owning user (auth + sort by time)
finwise.assistant_messages.createIndex(
  { userId: 1, sessionId: 1, createdAt: 1 },
  { name: "assistant_messages_userId_sessionId_createdAt" }
);

print("FinWise indexes created on database: " + dbName);
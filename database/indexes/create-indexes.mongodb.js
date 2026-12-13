// FinWise AI – indexes for DATA-MODEL v2.0
// Run: mongosh "mongodb://localhost:27017/finwise" database/indexes/create-indexes.mongodb.js

const finwise = db.getSiblingDB("finwise");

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
finwise.subscriptions.createIndex(
  { userId: 1, nextRenewalDate: 1 },
  { name: "subscriptions_userId_nextRenewalDate" }
);

finwise.budgets.createIndex(
  { userId: 1, category: 1, periodKey: 1 },
  { unique: true, name: "budgets_user_category_periodKey_unique" }
);
finwise.budgets.createIndex(
  { userId: 1, periodKey: 1 },
  { name: "budgets_userId_periodKey" }
);

finwise.debts.createIndex({ userId: 1 }, { name: "debts_userId" });

finwise.financial_goals.createIndex({ userId: 1 }, { name: "financial_goals_userId" });

finwise.assistant_sessions.createIndex(
  { userId: 1, updatedAt: -1 },
  { name: "assistant_sessions_userId_updatedAt" }
);

finwise.assistant_messages.createIndex(
  { userId: 1, sessionId: 1, createdAt: 1 },
  { name: "assistant_messages_userId_sessionId_createdAt" }
);

// Drop legacy index name if upgrading from v1.1
try {
  finwise.assistant_messages.dropIndex("assistant_messages_sessionId_createdAt");
} catch (e) {
  /* ignore if absent */
}

print("FinWise indexes (v2.0) applied on database: finwise");
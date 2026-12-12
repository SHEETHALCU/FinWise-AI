// FinWise AI – dev seed data (DATA-MODEL v1.1 — Decimal128 money fields)
// Run AFTER indexes:
//   mongosh "mongodb://localhost:27017/finwise" database/seeds/seed-finwise.mongodb.js
//
// Re-run safe: removes prior demo@finwise.local user tree only.

const finwise = db.getSiblingDB("finwise");
const DEMO_EMAIL = "demo@finwise.local";
const now = new Date();
const money = (value) => NumberDecimal(value);

const existing = finwise.users.findOne({ email: DEMO_EMAIL });
if (existing) {
  const uid = existing._id;
  finwise.transactions.deleteMany({ userId: uid });
  finwise.subscriptions.deleteMany({ userId: uid });
  finwise.budgets.deleteMany({ userId: uid });
  finwise.debts.deleteMany({ userId: uid });
  finwise.financial_goals.deleteMany({ userId: uid });
  const sessions = finwise.assistant_sessions.find({ userId: uid }, { _id: 1 }).toArray();
  const sessionIds = sessions.map((s) => s._id);
  if (sessionIds.length) {
    finwise.assistant_messages.deleteMany({ sessionId: { $in: sessionIds } });
  }
  finwise.assistant_sessions.deleteMany({ userId: uid });
  finwise.users.deleteOne({ _id: uid });
  print("Removed previous demo user and related documents.");
}

const userResult = finwise.users.insertOne({
  email: DEMO_EMAIL,
  passwordHash: "REPLACE_WITH_BCRYPT_FROM_BACKEND",
  name: "Demo User",
  createdAt: now,
  updatedAt: now,
});
const userId = userResult.insertedId;

const txNov = finwise.transactions.insertOne({
  userId,
  amount: money("9.99"),
  type: "expense",
  category: "subscriptions",
  description: "STREAMING SERVICE MONTHLY",
  date: new Date("2025-11-01T00:00:00.000Z"),
  createdAt: now,
  updatedAt: now,
});

const txDec = finwise.transactions.insertOne({
  userId,
  amount: money("9.99"),
  type: "expense",
  category: "subscriptions",
  description: "STREAMING SERVICE MONTHLY",
  date: new Date("2025-12-01T00:00:00.000Z"),
  createdAt: now,
  updatedAt: now,
});

finwise.transactions.insertOne({
  userId,
  amount: money("3000.00"),
  type: "income",
  category: "salary",
  description: "Monthly salary",
  date: new Date("2025-12-01T00:00:00.000Z"),
  createdAt: now,
  updatedAt: now,
});

finwise.subscriptions.insertOne({
  userId,
  name: "Streaming Service",
  amount: money("9.99"),
  billingCycle: "monthly",
  nextRenewal: new Date("2026-01-01T00:00:00.000Z"),
  status: "active",
  sourceTransactionIds: [txNov.insertedId, txDec.insertedId],
  confidence: 0.92,
  createdAt: now,
  updatedAt: now,
});

finwise.budgets.insertOne({
  userId,
  category: "subscriptions",
  limitAmount: money("50.00"),
  period: "2025-12",
  createdAt: now,
  updatedAt: now,
});

finwise.debts.insertOne({
  userId,
  name: "Student loan",
  principal: money("12000.00"),
  balance: money("8500.00"),
  interestRate: money("5.20"),
  dueDate: new Date("2026-06-15T00:00:00.000Z"),
  createdAt: now,
  updatedAt: now,
});

finwise.financial_goals.insertOne({
  userId,
  title: "Emergency fund",
  targetAmount: money("5000.00"),
  currentAmount: money("1200.00"),
  deadline: new Date("2026-12-31T00:00:00.000Z"),
  createdAt: now,
  updatedAt: now,
});

const sessionResult = finwise.assistant_sessions.insertOne({
  userId,
  title: "Welcome chat",
  createdAt: now,
  updatedAt: now,
});

finwise.assistant_messages.insertMany([
  {
    sessionId: sessionResult.insertedId,
    userId,
    role: "assistant",
    content: "Hi Demo User — ask me about subscriptions, budgets, or savings goals.",
    createdAt: now,
  },
]);

print("FinWise seed complete for " + DEMO_EMAIL);
printjson({
  database: "finwise",
  userId: userId,
  collections: finwise.getCollectionNames(),
});
// FinWise AI – dev seed (DATA-MODEL v2.1, Decimal128 money)
// Run AFTER indexes:
//   mongosh "mongodb://localhost:27017/finwise" database/seeds/seed-finwise.mongodb.js
//
// Re-run safe: removes prior demo@finwise.local user tree only.

const finwise = db.getSiblingDB("finwise");
const DEMO_EMAIL = "demo@finwise.local"; // already normalized (lowercase)
const now = new Date();
const money = (value) => NumberDecimal(value);

function purgeDemoUser() {
  const existing = finwise.users.findOne({ email: DEMO_EMAIL });
  if (!existing) return;
  const uid = existing._id;
  finwise.transactions.deleteMany({ userId: uid });
  finwise.subscriptions.deleteMany({ userId: uid });
  finwise.budgets.deleteMany({ userId: uid });
  finwise.debts.deleteMany({ userId: uid });
  finwise.financial_goals.deleteMany({ userId: uid });
  finwise.assistant_messages.deleteMany({ userId: uid });
  const sessions = finwise.assistant_sessions.find({ userId: uid }, { _id: 1 }).toArray();
  const sessionIds = sessions.map((s) => s._id);
  if (sessionIds.length) {
    finwise.assistant_messages.deleteMany({ sessionId: { $in: sessionIds } });
  }
  finwise.assistant_sessions.deleteMany({ userId: uid });
  finwise.users.deleteOne({ _id: uid });
  print("Removed previous demo user and related documents.");
}

purgeDemoUser();

const userResult = finwise.users.insertOne({
  email: DEMO_EMAIL,
  passwordHash: "REPLACE_WITH_BCRYPT_FROM_BACKEND",
  name: "Demo User",
  role: "user",
  plan: "Personal Plan",
  monthlyIncomeTarget: money("5200.00"),
  preferences: {
    currency: "USD",
    renewalAlerts: true,
    renewalAlertDays: 3,
    budgetAlerts: true,
    aiWeeklyDigest: false,
  },
  createdAt: now,
  updatedAt: now,
});
const userId = userResult.insertedId;

const txNov = finwise.transactions.insertOne({
  userId,
  merchant: "StreamFlix",
  notes: "Streaming monthly",
  amount: money("9.99"),
  type: "expense",
  category: "subscriptions",
  date: new Date("2025-11-01T00:00:00.000Z"),
  createdAt: now,
  updatedAt: now,
});

const txDec = finwise.transactions.insertOne({
  userId,
  merchant: "StreamFlix",
  notes: "Streaming monthly",
  amount: money("9.99"),
  type: "expense",
  category: "subscriptions",
  date: new Date("2025-12-01T00:00:00.000Z"),
  createdAt: now,
  updatedAt: now,
});

finwise.transactions.insertOne({
  userId,
  merchant: "Employer Payroll",
  notes: "Monthly salary",
  amount: money("5200.00"),
  type: "income",
  category: "salary",
  date: new Date("2025-12-01T00:00:00.000Z"),
  createdAt: now,
  updatedAt: now,
});

const streamflix = finwise.subscriptions.insertOne({
  userId,
  name: "StreamFlix",
  category: "streaming",
  amount: money("9.99"),
  billingCycle: "monthly",
  nextRenewalDate: new Date("2026-01-01T00:00:00.000Z"),
  lastChargedDate: new Date("2025-12-01T00:00:00.000Z"),
  status: "active",
  sourceTransactionIds: [txNov.insertedId, txDec.insertedId],
  confidence: 0.92,
  lastUsedDaysAgo: 2,
  aiInsight: "Recurring charge matches prior months at the same merchant.",
  createdAt: now,
  updatedAt: now,
});

finwise.subscriptions.insertOne({
  userId,
  name: "StreamPlus",
  category: "streaming",
  amount: money("12.99"),
  billingCycle: "monthly",
  nextRenewalDate: new Date("2026-01-05T00:00:00.000Z"),
  status: "duplicate",
  duplicateOf: "StreamFlix",
  duplicateOfId: streamflix.insertedId,
  confidence: 0.75,
  lastUsedDaysAgo: 45,
  aiInsight: "Overlapping streaming plans; consider cancelling one.",
  createdAt: now,
  updatedAt: now,
});

// spent for 2025-12 subscriptions = Dec expense only (9.99); income excluded; Nov is another period
finwise.budgets.insertOne({
  userId,
  category: "subscriptions",
  limitAmount: money("50.00"),
  spent: money("9.99"),
  periodKey: "2025-12",
  period: "December 2025",
  createdAt: now,
  updatedAt: now,
});

finwise.debts.insertOne({
  userId,
  name: "Student loan",
  lender: "Federal Direct",
  principal: money("12000.00"),
  balance: money("8500.00"),
  interestRate: money("5.20"),
  minimumPayment: money("145.00"),
  dueDate: new Date("2026-06-15T00:00:00.000Z"),
  createdAt: now,
  updatedAt: now,
});

finwise.financial_goals.insertOne({
  userId,
  title: "Emergency fund",
  targetAmount: money("5000.00"),
  currentAmount: money("1200.00"),
  monthlyContribution: money("250.00"),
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
    role: "user",
    content: "What subscriptions should I review?",
    createdAt: new Date(now.getTime() - 60000),
  },
  {
    sessionId: sessionResult.insertedId,
    userId,
    role: "assistant",
    content:
      "You have two streaming plans. StreamPlus looks unused — cancelling could save about $13 per month.",
    highlights: ["StreamPlus unused ~45 days", "Potential savings ~$12.99/mo"],
    usedLlm: false,
    createdAt: now,
  },
]);

print("FinWise seed (v2.1) complete for " + DEMO_EMAIL);
printjson({
  database: "finwise",
  userId: userId,
  sessionId: sessionResult.insertedId,
  collections: finwise.getCollectionNames(),
});
import { buildMonthlyCashflow, calculateSubscriptionSummary } from '../utils/finance';
import { formatCurrency, formatExactCurrency } from '../utils/formatters';

export const MOCK_USER = {
  id: 'usr_101',
  name: 'Aarav Sharma',
  email: 'aarav@finwise.ai',
  monthlyIncomeTarget: 6200,
  role: 'Personal Plan',
};

export const DEFAULT_USER_SETTINGS = {
  currency: 'USD',
  renewalAlerts: true,
  renewalAlertDays: 3,
  budgetAlerts: true,
  aiWeeklyDigest: true,
};

export const INITIAL_TRANSACTIONS = [
  {
    id: 'tx_01',
    date: '2026-12-01',
    merchant: 'TechCorp Payroll',
    category: 'Salary',
    type: 'income',
    amount: 5400,
    notes: 'Monthly salary deposit',
  },
  {
    id: 'tx_02',
    date: '2026-12-02',
    merchant: 'GreenValley Apartments',
    category: 'Housing',
    type: 'expense',
    amount: 1650,
    notes: 'December rent',
  },
  {
    id: 'tx_03',
    date: '2026-12-03',
    merchant: 'Whole Foods Market',
    category: 'Groceries',
    type: 'expense',
    amount: 142.8,
    notes: 'Weekly groceries',
  },
  {
    id: 'tx_04',
    date: '2026-12-04',
    merchant: 'Spotify Duo',
    category: 'Subscriptions',
    type: 'expense',
    amount: 14.99,
    notes: 'Recurring music plan',
  },
  {
    id: 'tx_05',
    date: '2026-12-05',
    merchant: 'Adobe Creative Cloud',
    category: 'Subscriptions',
    type: 'expense',
    amount: 59.99,
    notes: 'Auto-renewed software',
  },
  {
    id: 'tx_06',
    date: '2026-12-06',
    merchant: 'Blue Bottle Coffee & Bistro',
    category: 'Dining',
    type: 'expense',
    amount: 48.5,
    notes: 'Weekend brunch',
  },
  {
    id: 'tx_07',
    date: '2026-12-07',
    merchant: 'Design Consulting',
    category: 'Freelance',
    type: 'income',
    amount: 850,
    notes: 'UI audit sprint',
  },
  {
    id: 'tx_08',
    date: '2026-12-08',
    merchant: 'Dropbox Plus',
    category: 'Subscriptions',
    type: 'expense',
    amount: 11.99,
    notes: 'Cloud backup',
  },
  {
    id: 'tx_09',
    date: '2026-12-09',
    merchant: 'City Metro & Uber',
    category: 'Transport',
    type: 'expense',
    amount: 76.25,
    notes: 'Commute pass & rides',
  },
  {
    id: 'tx_10',
    date: '2026-12-10',
    merchant: 'Trader Joe’s',
    category: 'Groceries',
    type: 'expense',
    amount: 118.4,
    notes: 'Pantry restock',
  },
];

export const INITIAL_SUBSCRIPTIONS = [
  {
    id: 'sub_01',
    name: 'Adobe Creative Cloud',
    category: 'Productivity',
    amount: 59.99,
    billingCycle: 'monthly',
    nextRenewalDate: '2026-12-14',
    status: 'unused',
    confidence: 0.96,
    lastUsedDaysAgo: 47,
    aiInsight: 'No usage detected in 47 days. Cancelling saves $719.88/year.',
  },
  {
    id: 'sub_02',
    name: 'Dropbox Plus',
    category: 'Cloud Storage',
    amount: 11.99,
    billingCycle: 'monthly',
    nextRenewalDate: '2026-12-18',
    status: 'duplicate',
    duplicateOf: 'Google One 2TB',
    confidence: 0.93,
    lastUsedDaysAgo: 21,
    aiInsight: 'Overlaps with Google One 2TB. Consolidating saves $143.88/year.',
  },
  {
    id: 'sub_03',
    name: 'Google One 2TB',
    category: 'Cloud Storage',
    amount: 9.99,
    billingCycle: 'monthly',
    nextRenewalDate: '2026-12-22',
    status: 'active',
    confidence: 0.98,
    lastUsedDaysAgo: 1,
    aiInsight: 'Actively used for device backups; lower cost than Dropbox Plus.',
  },
  {
    id: 'sub_04',
    name: 'Spotify Duo',
    category: 'Entertainment',
    amount: 14.99,
    billingCycle: 'monthly',
    nextRenewalDate: '2026-12-12',
    status: 'duplicate',
    duplicateOf: 'Apple Music',
    confidence: 0.91,
    lastUsedDaysAgo: 2,
    aiInsight: 'Overlaps with active Apple Music plan. Consolidating saves $179.88/year.',
  },
  {
    id: 'sub_05',
    name: 'Apple Music',
    category: 'Entertainment',
    amount: 10.99,
    billingCycle: 'monthly',
    nextRenewalDate: '2026-12-26',
    status: 'unused',
    confidence: 0.89,
    lastUsedDaysAgo: 34,
    aiInsight: 'Low playback activity compared to Spotify Duo.',
  },
  {
    id: 'sub_06',
    name: 'GitHub Copilot',
    category: 'Developer Tools',
    amount: 10.0,
    billingCycle: 'monthly',
    nextRenewalDate: '2026-12-28',
    status: 'active',
    confidence: 0.99,
    lastUsedDaysAgo: 0,
    aiInsight: 'Daily active usage detected.',
  },
  {
    id: 'sub_07',
    name: 'Equinox+ Digital',
    category: 'Fitness',
    amount: 39.99,
    billingCycle: 'monthly',
    nextRenewalDate: '2026-12-15',
    status: 'unused',
    confidence: 0.94,
    lastUsedDaysAgo: 38,
    aiInsight: 'No sessions logged in 38 days before Dec 15 renewal.',
  },
];

const initialSubscriptionSummary = calculateSubscriptionSummary(INITIAL_SUBSCRIPTIONS);
const subBudgetLimit = 120;
const subBudgetOverrunPct = (
  ((initialSubscriptionSummary.monthlySpend - subBudgetLimit) / subBudgetLimit) *
  100
).toFixed(1);

export const INITIAL_BUDGETS = [
  { id: 'bud_01', category: 'Groceries', limit: 550, spent: 390, period: 'December 2026' },
  { id: 'bud_02', category: 'Dining', limit: 300, spent: 268, period: 'December 2026' },
  {
    id: 'bud_03',
    category: 'Subscriptions',
    limit: subBudgetLimit,
    spent: initialSubscriptionSummary.monthlySpend,
    period: 'December 2026',
  },
  { id: 'bud_04', category: 'Transport', limit: 220, spent: 132, period: 'December 2026' },
  { id: 'bud_05', category: 'Housing', limit: 1700, spent: 1650, period: 'December 2026' },
];

export const INITIAL_DEBTS = [
  {
    id: 'dbt_01',
    name: 'Federal Student Loan',
    lender: 'Nelnet',
    balance: 11400,
    originalAmount: 18000,
    apr: 4.5,
    minimumPayment: 215,
    dueDate: '2026-12-20',
  },
  {
    id: 'dbt_02',
    name: 'Sapphire Rewards Card',
    lender: 'Chase',
    balance: 1480,
    originalAmount: 3200,
    apr: 19.99,
    minimumPayment: 65,
    dueDate: '2026-12-16',
  },
];

export const INITIAL_GOALS = [
  {
    id: 'gol_01',
    name: '6-Month Emergency Fund',
    targetAmount: 15000,
    currentAmount: 10850,
    targetDate: '2027-06-30',
    monthlyContribution: 450,
  },
  {
    id: 'gol_02',
    name: 'Japan Spring Trip',
    targetAmount: 4200,
    currentAmount: 2750,
    targetDate: '2027-04-01',
    monthlyContribution: 250,
  },
  {
    id: 'gol_03',
    name: 'Debt-Free Credit Card',
    targetAmount: 1480,
    currentAmount: 820,
    targetDate: '2027-02-15',
    monthlyContribution: 220,
  },
];

export const HISTORICAL_CASHFLOW = [
  { month: 'Jul', income: 5600, expenses: 3420 },
  { month: 'Aug', income: 5850, expenses: 3690 },
  { month: 'Sep', income: 5400, expenses: 3280 },
  { month: 'Oct', income: 6100, expenses: 3590 },
  { month: 'Nov', income: 5900, expenses: 3810 },
];

export const MONTHLY_CASHFLOW = buildMonthlyCashflow(
  HISTORICAL_CASHFLOW,
  INITIAL_TRANSACTIONS,
  'Dec'
);

function formatPlanNames(plans, currency = 'USD') {
  return plans
    .map((s) => `${s.name} (${formatExactCurrency(s.amount, currency)}/mo)`)
    .join(', ');
}

export function buildInitialAssistantGreeting(
  subscriptions = INITIAL_SUBSCRIPTIONS,
  budgets = INITIAL_BUDGETS,
  userName = '',
  currency = 'USD'
) {
  const summary = calculateSubscriptionSummary(subscriptions);
  const unusedPlans = subscriptions.filter((s) => s.status === 'unused');
  const duplicatePlans = subscriptions.filter((s) => s.status === 'duplicate');
  const subBudget = budgets.find((b) => b.category === 'Subscriptions');
  const subBudgetLimit = subBudget?.limit || 120;
  const overrunPct = (((summary.monthlySpend - subBudgetLimit) / subBudgetLimit) * 100).toFixed(1);

  const planWord = summary.flaggedCount === 1 ? 'plan' : 'plans';
  const trimmedName = String(userName || '').trim();
  const greetingPrefix = trimmedName ? `Hi ${trimmedName}!` : 'Hi there!';

  const content =
    summary.flaggedCount > 0
      ? `${greetingPrefix} I scanned your recent transactions and subscriptions. You can save **${formatExactCurrency(summary.potentialSavings, currency)}/month (${formatExactCurrency(summary.annualPotentialSavings, currency)}/year)** across ${summary.flaggedCount} flagged ${planWord}: **${summary.unusedCount} unused** (${formatPlanNames(unusedPlans, currency) || 'none'} — **${formatExactCurrency(summary.unusedSavings, currency)}/mo**) and **${summary.duplicateCount} duplicate** (${formatPlanNames(duplicatePlans, currency) || 'none'} — **${formatExactCurrency(summary.duplicateSavings, currency)}/mo**).`
      : `${greetingPrefix} I scanned your recent transactions and subscriptions. All ${summary.activeCount} active subscriptions (${formatExactCurrency(summary.monthlySpend, currency)}/month) are in good shape with no unused or duplicate plans flagged.`;

  const budgetHighlight =
    summary.monthlySpend > subBudgetLimit
      ? `Subscriptions budget is ${overrunPct}% over target (${formatExactCurrency(summary.monthlySpend, currency)} / ${formatCurrency(subBudgetLimit, currency)})`
      : `Subscriptions budget is within target (${formatExactCurrency(summary.monthlySpend, currency)} / ${formatCurrency(subBudgetLimit, currency)})`;

  const highlights =
    summary.flaggedCount > 0
      ? [
          `Unused savings: ${formatExactCurrency(summary.unusedSavings, currency)}/mo • Duplicate savings: ${formatExactCurrency(summary.duplicateSavings, currency)}/mo`,
          budgetHighlight,
          'Credit card APR (19.99%) should be prioritized over student loan (4.5%)',
        ]
      : [
          budgetHighlight,
          'Credit card APR (19.99%) should be prioritized over student loan (4.5%)',
        ];

  return {
    id: 'msg_01',
    role: 'assistant',
    timestamp: '2026-12-10T09:00:00Z',
    content,
    highlights,
  };
}

export const INITIAL_ASSISTANT_MESSAGES = [buildInitialAssistantGreeting()];

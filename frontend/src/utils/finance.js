export function roundCurrency(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

export function calculateTransactionSummary(transactions = []) {
  const income = roundCurrency(
    transactions
      .filter((t) => t.type === 'income')
      .reduce((sum, t) => sum + (Number(t.amount) || 0), 0)
  );
  const expenses = roundCurrency(
    transactions
      .filter((t) => t.type === 'expense')
      .reduce((sum, t) => sum + (Number(t.amount) || 0), 0)
  );
  const net = roundCurrency(income - expenses);
  const savingsRate = income > 0 ? Math.round(((income - expenses) / income) * 100) : 0;
  const activeExpenseCategoryCount = new Set(
    transactions.filter((t) => t.type === 'expense').map((t) => t.category)
  ).size;

  return {
    income,
    expenses,
    net,
    savingsRate,
    activeExpenseCategoryCount,
  };
}

export function calculateSubscriptionSummary(subscriptions = []) {
  const active = subscriptions.filter((s) => s.status !== 'cancelled');
  const unused = active.filter((s) => s.status === 'unused');
  const duplicate = active.filter((s) => s.status === 'duplicate');
  const flagged = active.filter(
    (s) => s.status === 'unused' || s.status === 'duplicate'
  );

  const monthlySpend = roundCurrency(
    active.reduce((sum, s) => sum + (Number(s.amount) || 0), 0)
  );
  const unusedSavings = roundCurrency(
    unused.reduce((sum, s) => sum + (Number(s.amount) || 0), 0)
  );
  const duplicateSavings = roundCurrency(
    duplicate.reduce((sum, s) => sum + (Number(s.amount) || 0), 0)
  );
  const potentialSavings = roundCurrency(unusedSavings + duplicateSavings);
  const annualPotentialSavings = roundCurrency(potentialSavings * 12);

  return {
    activeCount: active.length,
    monthlySpend,
    unusedCount: unused.length,
    unusedSavings,
    duplicateCount: duplicate.length,
    duplicateSavings,
    flaggedCount: flagged.length,
    potentialSavings,
    annualPotentialSavings,
  };
}

export function calculateIncomeChangePct(currentIncome, cashflow = []) {
  if (!Array.isArray(cashflow) || cashflow.length < 2) return null;
  const previous = cashflow[cashflow.length - 2];
  const prevIncome = Number(previous?.income) || 0;
  if (prevIncome <= 0) return null;
  return Math.round(((Number(currentIncome) - prevIncome) / prevIncome) * 1000) / 10;
}

export function buildMonthlyCashflow(
  historicalCashflow = [],
  transactions = [],
  currentMonthLabel = 'Dec'
) {
  const { income, expenses } = calculateTransactionSummary(transactions);
  const history = historicalCashflow.filter((m) => m.month !== currentMonthLabel);
  return [...history, { month: currentMonthLabel, income, expenses }];
}

function extractYearMonth(dateStr) {
  if (!dateStr) return null;
  const match = /^(\d{4})-(\d{2})/.exec(String(dateStr).trim());
  if (match) {
    return { year: Number(match[1]), month: Number(match[2]) };
  }
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return null;
  return { year: parsed.getFullYear(), month: parsed.getMonth() + 1 };
}

export function deriveCashflowFromTransactions(transactions = [], maxMonths = 6) {
  if (!Array.isArray(transactions) || transactions.length === 0) return [];

  const totalsByMonth = new Map();
  let latestSortKey = -1;

  transactions.forEach((tx) => {
    const ym = extractYearMonth(tx?.date);
    if (!ym) return;
    const sortKey = ym.year * 12 + (ym.month - 1);
    const key = `${ym.year}-${String(ym.month).padStart(2, '0')}`;
    if (!totalsByMonth.has(key)) {
      totalsByMonth.set(key, { income: 0, expenses: 0 });
    }
    const bucket = totalsByMonth.get(key);
    const amount = Number(tx.amount) || 0;
    if (tx.type === 'income') {
      bucket.income = roundCurrency(bucket.income + amount);
    } else if (tx.type === 'expense') {
      bucket.expenses = roundCurrency(bucket.expenses + amount);
    }
    if (sortKey > latestSortKey) {
      latestSortKey = sortKey;
    }
  });

  if (latestSortKey < 0) return [];

  const monthFormatter = new Intl.DateTimeFormat('en-US', { month: 'short' });
  const result = [];
  for (let offset = maxMonths - 1; offset >= 0; offset -= 1) {
    const absoluteMonth = latestSortKey - offset;
    const year = Math.floor(absoluteMonth / 12);
    const monthIndex = ((absoluteMonth % 12) + 12) % 12;
    const key = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
    const bucket = totalsByMonth.get(key) || { income: 0, expenses: 0 };
    result.push({
      month: monthFormatter.format(new Date(year, monthIndex, 1)),
      income: bucket.income,
      expenses: bucket.expenses,
    });
  }

  return result;
}

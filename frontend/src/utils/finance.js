export function roundCurrency(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

export function getLocalDateString(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function extractPeriodKey(dateStr) {
  if (!dateStr) return null;
  const match = /^(\d{4})-(\d{2})/.exec(String(dateStr).trim());
  if (match) {
    return `${match[1]}-${match[2]}`;
  }
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return null;
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}`;
}

export function filterTransactionsForActiveMonth(transactions = [], budgets = []) {
  if (!Array.isArray(transactions) || transactions.length === 0) {
    return { periodKey: extractPeriodKey(getLocalDateString()), transactions: [] };
  }

  const currentPeriod = extractPeriodKey(getLocalDateString());
  const hasCurrentMonthBudget =
    Array.isArray(budgets) && budgets.some((b) => b.periodKey === currentPeriod);
  const hasCurrentMonthTx = transactions.some((t) => extractPeriodKey(t?.date) === currentPeriod);

  let activePeriod = currentPeriod;
  if (!hasCurrentMonthBudget && !hasCurrentMonthTx) {
    const periods = transactions
      .map((t) => extractPeriodKey(t?.date))
      .filter(Boolean)
      .sort();
    if (periods.length > 0) {
      activePeriod = periods[periods.length - 1];
    }
  }

  return {
    periodKey: activePeriod,
    transactions: transactions.filter((t) => extractPeriodKey(t?.date) === activePeriod),
  };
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

export function getMonthlySubscriptionAmount(sub) {
  const amount = Number(sub?.amount) || 0;
  const cycle = String(sub?.billingCycle || 'monthly').toLowerCase();
  if (cycle === 'yearly') return roundCurrency(amount / 12);
  if (cycle === 'quarterly') return roundCurrency(amount / 3);
  if (cycle === 'weekly') return roundCurrency((amount * 52) / 12);
  if (cycle === 'biweekly') return roundCurrency((amount * 26) / 12);
  return roundCurrency(amount);
}

function parseIsoDateParts(dateStr) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || '').trim());
  if (!match) return null;
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
}

function formatIsoDateParts(year, month, day) {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function advanceDateByCycle(dateStr, billingCycle = 'monthly') {
  const base = parseIsoDateParts(dateStr) || parseIsoDateParts(getLocalDateString());
  const cycle = String(billingCycle || 'monthly').toLowerCase();

  if (cycle === 'weekly' || cycle === 'biweekly') {
    const dt = new Date(base.year, base.month - 1, base.day);
    dt.setDate(dt.getDate() + (cycle === 'weekly' ? 7 : 14));
    return getLocalDateString(dt);
  }

  let monthsToAdd = 1;
  if (cycle === 'quarterly') monthsToAdd = 3;
  else if (cycle === 'yearly') monthsToAdd = 12;

  const zeroBasedMonth = (base.month - 1) + monthsToAdd;
  const targetYear = base.year + Math.floor(zeroBasedMonth / 12);
  const targetMonthIndex = ((zeroBasedMonth % 12) + 12) % 12;
  const lastDayOfTargetMonth = new Date(targetYear, targetMonthIndex + 1, 0).getDate();
  const clampedDay = Math.min(base.day, lastDayOfTargetMonth);

  return formatIsoDateParts(targetYear, targetMonthIndex + 1, clampedDay);
}

export function getSubscriptionCycleKey(sub, referenceDate = getLocalDateString()) {
  const anchor = sub?.nextRenewalDate || referenceDate;
  return `${sub?.id || 'sub'}:${anchor}`;
}

export function isSameBillingCycle(dateA, dateB, billingCycle = 'monthly') {
  const a = parseIsoDateParts(dateA);
  const b = parseIsoDateParts(dateB);
  if (!a || !b) return false;

  const cycle = String(billingCycle || 'monthly').toLowerCase();
  if (cycle === 'yearly') return a.year === b.year;
  if (cycle === 'quarterly') {
    return a.year === b.year && Math.floor((a.month - 1) / 3) === Math.floor((b.month - 1) / 3);
  }
  if (cycle === 'monthly') return a.year === b.year && a.month === b.month;

  const dA = new Date(a.year, a.month - 1, a.day);
  const dB = new Date(b.year, b.month - 1, b.day);
  const diffDays = Math.abs(Math.round((dB.getTime() - dA.getTime()) / (1000 * 60 * 60 * 24)));
  return cycle === 'weekly' ? diffDays < 7 : diffDays < 14;
}

export function isSubscriptionPaidForCurrentCycle(sub, referenceDate = getLocalDateString()) {
  if (!sub || sub.status === 'cancelled' || !sub.lastChargedDate) return false;
  if (sub.lastChargedDate === referenceDate) return true;
  if (sub.nextRenewalDate && sub.nextRenewalDate > referenceDate) {
    return isSameBillingCycle(sub.lastChargedDate, referenceDate, sub.billingCycle);
  }
  return false;
}

export function calculateSubscriptionSummary(subscriptions = []) {
  const active = subscriptions.filter((s) => s.status !== 'cancelled');
  const unused = active.filter((s) => s.status === 'unused');
  const duplicate = active.filter((s) => s.status === 'duplicate');
  const flagged = active.filter(
    (s) => s.status === 'unused' || s.status === 'duplicate'
  );

  const monthlySpend = roundCurrency(
    active.reduce((sum, s) => sum + getMonthlySubscriptionAmount(s), 0)
  );
  const unusedSavings = roundCurrency(
    unused.reduce((sum, s) => sum + getMonthlySubscriptionAmount(s), 0)
  );
  const duplicateSavings = roundCurrency(
    duplicate.reduce((sum, s) => sum + getMonthlySubscriptionAmount(s), 0)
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

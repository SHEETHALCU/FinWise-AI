import { describe, expect, it } from 'vitest';
import {
  INITIAL_ASSISTANT_MESSAGES,
  INITIAL_SUBSCRIPTIONS,
  INITIAL_TRANSACTIONS,
  MONTHLY_CASHFLOW,
} from '../services/mockData';
import {
  buildMonthlyCashflow,
  calculateIncomeChangePct,
  calculateSubscriptionSummary,
  calculateTransactionSummary,
  deriveCashflowFromTransactions,
} from '../utils/finance';

describe('Financial calculations & mock data consistency', () => {
  it('computes transaction totals matching December cashflow', () => {
    const summary = calculateTransactionSummary(INITIAL_TRANSACTIONS);
    expect(summary.income).toBe(6250);
    expect(summary.expenses).toBe(2122.92);
    expect(summary.net).toBe(4127.08);
    expect(summary.savingsRate).toBe(66);

    const dec = MONTHLY_CASHFLOW[MONTHLY_CASHFLOW.length - 1];
    expect(dec.month).toBe('Dec');
    expect(dec.income).toBe(summary.income);
    expect(dec.expenses).toBe(summary.expenses);
  });

  it('distinguishes unused and duplicate subscription savings consistently', () => {
    const subs = calculateSubscriptionSummary(INITIAL_SUBSCRIPTIONS);
    expect(subs.activeCount).toBe(7);
    expect(subs.monthlySpend).toBe(157.94);
    expect(subs.unusedCount).toBe(3);
    expect(subs.unusedSavings).toBe(110.97);
    expect(subs.duplicateCount).toBe(2);
    expect(subs.duplicateSavings).toBe(26.98);
    expect(subs.flaggedCount).toBe(5);
    expect(subs.potentialSavings).toBe(137.95);
    expect(subs.annualPotentialSavings).toBe(1655.4);
  });

  it('derives month-over-month income percentage from cashflow', () => {
    expect(calculateIncomeChangePct(6250, MONTHLY_CASHFLOW)).toBe(5.9);
    const updatedCashflow = buildMonthlyCashflow(
      MONTHLY_CASHFLOW.slice(0, -1),
      [...INITIAL_TRANSACTIONS, { id: 'tx_extra', type: 'income', amount: 500, category: 'Bonus' }],
      'Dec'
    );
    expect(updatedCashflow[updatedCashflow.length - 1].income).toBe(6750);
    expect(calculateIncomeChangePct(6750, updatedCashflow)).toBe(14.4);
  });

  it('keeps initial AI assistant message and Spotify insight aligned with actual data', () => {
    const initialMsg = INITIAL_ASSISTANT_MESSAGES[0].content;
    expect(initialMsg).toContain('$137.95/month');
    expect(initialMsg).toContain('$1,655.40/year');
    expect(initialMsg).toContain('Adobe Creative Cloud');
    expect(initialMsg).toContain('Equinox+ Digital');
    expect(initialMsg).toContain('Apple Music');
    expect(initialMsg).toContain('Dropbox Plus');
    expect(initialMsg).toContain('Spotify Duo');
    expect(initialMsg).toContain('$110.97/mo');
    expect(initialMsg).toContain('$26.98/mo');

    const spotify = INITIAL_SUBSCRIPTIONS.find((s) => s.id === 'sub_04');
    expect(spotify.aiInsight).not.toMatch(/Renewing in 2 days/i);
  });

  it('derives six monthly cashflow totals from transaction dates and amounts', () => {
    expect(deriveCashflowFromTransactions([])).toEqual([]);

    const derived = deriveCashflowFromTransactions([
      { date: '2026-10-05', type: 'income', amount: 4000 },
      { date: '2026-10-12', type: 'expense', amount: 1500.25 },
      { date: '2026-12-01', type: 'income', amount: 5400 },
      { date: '2026-12-03', type: 'expense', amount: 1200.5 },
    ]);

    expect(derived).toHaveLength(6);
    expect(derived[0]).toEqual({ month: 'Jul', income: 0, expenses: 0 });
    expect(derived[3]).toEqual({ month: 'Oct', income: 4000, expenses: 1500.25 });
    expect(derived[4]).toEqual({ month: 'Nov', income: 0, expenses: 0 });
    expect(derived[5]).toEqual({ month: 'Dec', income: 5400, expenses: 1200.5 });
  });
});

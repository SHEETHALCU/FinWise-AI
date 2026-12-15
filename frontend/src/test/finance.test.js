import { describe, expect, it } from 'vitest';
import {
  INITIAL_ASSISTANT_MESSAGES,
  INITIAL_SUBSCRIPTIONS,
  INITIAL_TRANSACTIONS,
  MONTHLY_CASHFLOW,
} from '../services/mockData';
import {
  advanceDateByCycle,
  buildMonthlyCashflow,
  calculateIncomeChangePct,
  calculateSubscriptionSummary,
  calculateTransactionSummary,
  deriveCashflowFromTransactions,
  isSubscriptionPaidForCurrentCycle,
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

  it('normalizes yearly, quarterly, and weekly subscription cycles to monthly spend and ignores cancelled plans', () => {
    const subs = calculateSubscriptionSummary([
      { id: 's1', amount: 1200, billingCycle: 'yearly', status: 'active' },
      { id: 's2', amount: 300, billingCycle: 'quarterly', status: 'unused' },
      { id: 's3', amount: 500, billingCycle: 'monthly', status: 'cancelled' },
    ]);
    expect(subs.activeCount).toBe(2);
    expect(subs.monthlySpend).toBe(200);
    expect(subs.unusedSavings).toBe(100);
    expect(subs.annualPotentialSavings).toBe(1200);
  });

  it('advances renewal dates across weekly, biweekly, monthly (clamped), quarterly, and yearly cycles', () => {
    expect(advanceDateByCycle('2026-12-01', 'weekly')).toBe('2026-12-08');
    expect(advanceDateByCycle('2026-12-01', 'biweekly')).toBe('2026-12-15');
    expect(advanceDateByCycle('2027-01-31', 'monthly')).toBe('2027-02-28');
    expect(advanceDateByCycle('2026-12-14', 'quarterly')).toBe('2027-03-14');
    expect(advanceDateByCycle('2026-12-14', 'yearly')).toBe('2027-12-14');

    expect(
      isSubscriptionPaidForCurrentCycle(
        { status: 'active', billingCycle: 'monthly', lastChargedDate: '2026-12-14', nextRenewalDate: '2027-01-14' },
        '2026-12-14'
      )
    ).toBe(true);
    expect(
      isSubscriptionPaidForCurrentCycle(
        { status: 'active', billingCycle: 'monthly', lastChargedDate: '2026-11-14', nextRenewalDate: '2026-12-14' },
        '2026-12-14'
      )
    ).toBe(false);
    expect(
      isSubscriptionPaidForCurrentCycle(
        { status: 'cancelled', billingCycle: 'monthly', lastChargedDate: '2026-12-14', nextRenewalDate: '2027-01-14' },
        '2026-12-14'
      )
    ).toBe(false);
  });
});

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  CalendarClock,
  CreditCard,
  PiggyBank,
  RotateCcw,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { CashflowBarChart, SpendingDonutChart } from '../components/Charts';
import { useAuth } from '../context/AuthContext';
import { planningApi, subscriptionsApi, transactionsApi } from '../services/apiClient';
import {
  calculateIncomeChangePct,
  calculateSubscriptionSummary,
  calculateTransactionSummary,
  deriveCashflowFromTransactions,
  filterTransactionsForActiveMonth,
} from '../utils/finance';
import { daysUntil, formatCurrency, formatDate, formatExactCurrency } from '../utils/formatters';

export default function DashboardPage() {
  const { currency } = useAuth();
  const [transactions, setTransactions] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [cashflow, setCashflow] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const mountedRef = useRef(true);
  const loadingRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadDashboard = useCallback(async () => {
    if (loadingRef.current) return;

    loadingRef.current = true;
    setLoading(true);
    setLoadError('');

    try {
      const [txs, subs, overview] = await Promise.all([
        transactionsApi.list(),
        subscriptionsApi.list(),
        planningApi.getOverview(),
      ]);
      if (!mountedRef.current) return;
      const safeTxs = txs || [];
      setTransactions(safeTxs);
      setSubscriptions(subs || []);
      setBudgets(overview?.budgets || []);
      const serverCashflow = overview?.cashflow || [];
      setCashflow(
        serverCashflow.length > 0
          ? serverCashflow
          : deriveCashflowFromTransactions(safeTxs, 6)
      );
    } catch (err) {
      if (mountedRef.current) {
        setLoadError(err?.message || 'Unable to load dashboard data. Please try again.');
      }
    } finally {
      loadingRef.current = false;
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const activeMonth = useMemo(
    () => filterTransactionsForActiveMonth(transactions, budgets),
    [transactions, budgets]
  );

  const stats = useMemo(() => {
    const txSummary = calculateTransactionSummary(activeMonth.transactions);
    const subSummary = calculateSubscriptionSummary(subscriptions);
    const incomeChangePct = calculateIncomeChangePct(txSummary.income, cashflow);

    return {
      income: txSummary.income,
      expenses: txSummary.expenses,
      monthlySubs: subSummary.monthlySpend,
      flaggedCount: subSummary.flaggedCount,
      unusedCount: subSummary.unusedCount,
      unusedSavings: subSummary.unusedSavings,
      duplicateCount: subSummary.duplicateCount,
      duplicateSavings: subSummary.duplicateSavings,
      potentialSavings: subSummary.potentialSavings,
      annualPotentialSavings: subSummary.annualPotentialSavings,
      savingsRate: txSummary.savingsRate,
      incomeChangePct,
    };
  }, [activeMonth.transactions, subscriptions, cashflow]);

  const spendingByCategory = useMemo(() => {
    const map = {};
    activeMonth.transactions
      .filter((t) => t.type === 'expense' && (Number(t.amount) || 0) > 0)
      .forEach((t) => {
        const category = t.category || 'Uncategorized';
        map[category] = (map[category] || 0) + Number(t.amount);
      });
    return Object.entries(map)
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);
  }, [activeMonth.transactions]);

  const upcomingRenewals = useMemo(() => {
    return subscriptions
      .filter((s) => s.status !== 'cancelled')
      .slice()
      .sort((a, b) => new Date(a.nextRenewalDate) - new Date(b.nextRenewalDate))
      .slice(0, 4);
  }, [subscriptions]);

  if (loading) {
    return (
      <div
        className="card"
        role="status"
        aria-live="polite"
        style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}
      >
        Loading your FinWise AI overview...
      </div>
    );
  }

  if (loadError) {
    return (
      <div
        className="alert-banner alert-danger"
        role="alert"
        style={{ alignItems: 'center', justifyContent: 'space-between' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <AlertCircle size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
          <span>Could not load your FinWise AI overview: {loadError}</span>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={loadDashboard}
          disabled={loading}
        >
          <RotateCcw size={13} aria-hidden="true" />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  return (
    <>
      {stats.flaggedCount > 0 && (
        <div className="alert-banner alert-ai">
          <Sparkles size={20} style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ flex: 1 }}>
            <strong>
              AI Subscription Alert: {stats.flaggedCount} subscriptions need your review
            </strong>
            <p style={{ fontSize: 13, marginTop: 2 }}>
              {stats.unusedCount} unused ({formatExactCurrency(stats.unusedSavings, currency)}/mo) and{' '}
              {stats.duplicateCount} duplicate ({formatExactCurrency(stats.duplicateSavings, currency)}/mo)
              {' '}— totaling{' '}
              <strong>{formatExactCurrency(stats.potentialSavings, currency)}/month</strong> (
              {formatCurrency(stats.annualPotentialSavings, currency)}/year).
            </p>
          </div>
          <Link to="/subscriptions" className="btn btn-ai btn-sm">
            Review Plans
          </Link>
        </div>
      )}

      <section className="kpi-grid">
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ color: 'var(--text-muted)', fontSize: 13, fontWeight: 500 }}>
              Monthly Income
            </span>
            <span
              className={`badge ${
                stats.incomeChangePct === null
                  ? 'badge-info'
                  : stats.incomeChangePct >= 0
                  ? 'badge-success'
                  : 'badge-danger'
              }`}
            >
              {stats.incomeChangePct === null ? (
                <>
                  <ArrowUpRight size={13} /> Tracked
                </>
              ) : stats.incomeChangePct >= 0 ? (
                <>
                  <ArrowUpRight size={13} /> +{stats.incomeChangePct}%
                </>
              ) : (
                <>
                  <ArrowDownRight size={13} /> {stats.incomeChangePct}%
                </>
              )}
            </span>
          </div>
          <div className="tabular-nums" style={{ fontSize: 26, fontWeight: 800, marginTop: 10 }}>
            {formatCurrency(stats.income, currency)}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 6 }}>
            Salary &amp; freelance deposits
          </div>
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ color: 'var(--text-muted)', fontSize: 13, fontWeight: 500 }}>
              Monthly Expenses
            </span>
            <span className="badge badge-info">
              <ArrowDownRight size={13} /> Tracked
            </span>
          </div>
          <div className="tabular-nums" style={{ fontSize: 26, fontWeight: 800, marginTop: 10 }}>
            {formatCurrency(stats.expenses, currency)}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 6 }}>
            Across {spendingByCategory.length} active{' '}
            {spendingByCategory.length === 1 ? 'category' : 'categories'}
          </div>
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ color: 'var(--text-muted)', fontSize: 13, fontWeight: 500 }}>
              Recurring Subscriptions
            </span>
            <CreditCard size={18} color="var(--brand-ai)" />
          </div>
          <div className="tabular-nums" style={{ fontSize: 26, fontWeight: 800, marginTop: 10 }}>
            {formatExactCurrency(stats.monthlySubs, currency)}
          </div>
          <div style={{ fontSize: 12, color: 'var(--color-danger)', marginTop: 6, fontWeight: 600 }}>
            {formatExactCurrency(stats.potentialSavings, currency)} potential savings/mo ({stats.unusedCount}{' '}
            unused, {stats.duplicateCount} duplicate)
          </div>
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ color: 'var(--text-muted)', fontSize: 13, fontWeight: 500 }}>
              Net Savings Rate
            </span>
            <PiggyBank size={18} color="var(--brand-primary)" />
          </div>
          <div className="tabular-nums" style={{ fontSize: 26, fontWeight: 800, marginTop: 10 }}>
            {stats.savingsRate}%
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 6 }}>
            Net cashflow: {formatCurrency(stats.income - stats.expenses, currency)}
          </div>
        </div>
      </section>

      <section className="grid-dashboard-main">
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Income vs. Expense Cashflow</h2>
              <p className="card-subtitle">6-month trend across connected accounts</p>
            </div>
            <Link to="/transactions" className="btn btn-secondary btn-sm">
              View Ledger
            </Link>
          </div>
          <CashflowBarChart data={cashflow} currency={currency} />
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Spending Breakdown</h2>
              <p className="card-subtitle">Top expense categories this month</p>
            </div>
            <Wallet size={18} color="var(--text-muted)" />
          </div>
          <SpendingDonutChart items={spendingByCategory} currency={currency} />
        </div>
      </section>

      <section className="grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Upcoming Subscription Renewals</h2>
              <p className="card-subtitle">Stay ahead of auto-renewals &amp; unused plans</p>
            </div>
            <CalendarClock size={18} color="var(--text-muted)" />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {upcomingRenewals.length === 0 ? (
              <div style={{ fontSize: 13, color: 'var(--text-muted)', padding: '12px 0' }}>
                No upcoming subscription renewals tracked yet.
              </div>
            ) : (
              upcomingRenewals.map((sub) => {
                const days = daysUntil(sub.nextRenewalDate);
                return (
                  <div
                    key={sub.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      flexWrap: 'wrap',
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        {sub.name}
                        {sub.status === 'unused' && (
                          <span className="badge badge-danger">Unused</span>
                        )}
                        {sub.status === 'duplicate' && (
                          <span className="badge badge-warning">Duplicate</span>
                        )}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                        Renews {formatDate(sub.nextRenewalDate)}{' '}
                        {days === 0 ? '(today)' : days !== null && days > 0 ? `(in ${days}d)` : ''}
                      </div>
                    </div>
                    <div className="tabular-nums" style={{ fontWeight: 700 }}>
                      {formatExactCurrency(sub.amount, currency)}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Recent Transactions</h2>
              <p className="card-subtitle">Latest activity synced to FinWise</p>
            </div>
            <Link to="/transactions" className="btn btn-secondary btn-sm">
              + Add Entry
            </Link>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Merchant</th>
                  <th>Category</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {transactions.length === 0 ? (
                  <tr>
                    <td colSpan={3} style={{ textAlign: 'center', padding: 20, color: 'var(--text-muted)' }}>
                      No recent transactions recorded yet.
                    </td>
                  </tr>
                ) : (
                  transactions.slice(0, 5).map((tx) => (
                    <tr key={tx.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{tx.merchant}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          {formatDate(tx.date)}
                        </div>
                      </td>
                      <td>
                        <span className="badge badge-neutral">{tx.category}</span>
                      </td>
                      <td
                        className="tabular-nums"
                        style={{
                          textAlign: 'right',
                          fontWeight: 700,
                          color: tx.type === 'income' ? 'var(--color-success)' : 'var(--text-primary)',
                        }}
                      >
                        {tx.type === 'income' ? '+' : '-'}
                        {formatExactCurrency(tx.amount, currency)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </>
  );
}

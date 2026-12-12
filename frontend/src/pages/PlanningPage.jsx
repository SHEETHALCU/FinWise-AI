import { useEffect, useMemo, useState } from 'react';
import { Landmark, Plus, Sparkles, Target, TrendingUp } from 'lucide-react';
import { planningApi } from '../services/apiClient';
import { formatCurrency, formatDate, formatExactCurrency } from '../utils/formatters';

export default function PlanningPage() {
  const [budgets, setBudgets] = useState([]);
  const [debts, setDebts] = useState([]);
  const [goals, setGoals] = useState([]);
  const [showBudgetModal, setShowBudgetModal] = useState(false);
  const [budgetForm, setBudgetForm] = useState({ category: '', limit: '' });

  useEffect(() => {
    planningApi.getOverview().then((data) => {
      setBudgets(data.budgets || []);
      setDebts(data.debts || []);
      setGoals(data.goals || []);
    });
  }, []);

  const handleCreateBudget = async (e) => {
    e.preventDefault();
    if (!budgetForm.category.trim() || !budgetForm.limit) return;
    const created = await planningApi.createBudget(budgetForm);
    setBudgets((prev) => [...prev, created]);
    setBudgetForm({ category: '', limit: '' });
    setShowBudgetModal(false);
  };

  const handleBoostGoal = async (goalId) => {
    const updated = await planningApi.contributeGoal(goalId, 100);
    setGoals((prev) => prev.map((g) => (g.id === goalId ? updated : g)));
  };

  const recommendation = useMemo(() => {
    const overBudgets = budgets
      .filter((b) => b.limit > 0 && b.spent > b.limit)
      .sort((a, b) => b.spent / b.limit - a.spent / a.limit);
    const topOver = overBudgets[0];
    const overrunPct = topOver
      ? (((topOver.spent - topOver.limit) / topOver.limit) * 100).toFixed(1)
      : null;
    const topDebt = [...debts].sort((a, b) => b.apr - a.apr)[0] || null;
    const annualInterest = topDebt
      ? Math.round(topDebt.balance * (topDebt.apr / 100))
      : null;
    return { topOver, overrunPct, topDebt, annualInterest };
  }, [budgets, debts]);

  return (
    <>
      <div className="alert-banner alert-ai">
        <Sparkles size={20} style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          <strong>AI Planning Recommendation:</strong>{' '}
          {recommendation.topOver ? (
            <>
              Your <em>{recommendation.topOver.category}</em> budget is exceeded by{' '}
              {recommendation.overrunPct}%
            </>
          ) : (
            <>All category budgets are currently within target</>
          )}
          {recommendation.topDebt && (
            <>
              , and your <em>{recommendation.topDebt.name}</em> carries a{' '}
              {recommendation.topDebt.apr}% APR (~{formatCurrency(recommendation.annualInterest)}/yr
              interest at current balance). Redirecting subscription savings here accelerates payoff.
            </>
          )}
        </div>
      </div>

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Monthly Category Budgets</h2>
            <p className="card-subtitle">Compare spending limits against live expenses</p>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setShowBudgetModal(true)}
          >
            <Plus size={14} /> New Budget
          </button>
        </div>

        <div className="grid-2" style={{ gap: 16 }}>
          {budgets.map((budget) => {
            const pct = Math.round((budget.spent / Math.max(budget.limit, 1)) * 100);
            const over = budget.spent > budget.limit;
            const warn = !over && pct >= 85;
            const barColor = over
              ? 'var(--color-danger)'
              : warn
              ? 'var(--color-warning)'
              : 'var(--brand-primary)';

            return (
              <div
                key={budget.id}
                style={{
                  padding: 16,
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 8,
                  }}
                >
                  <strong>{budget.category}</strong>
                  <span
                    className={`badge ${
                      over ? 'badge-danger' : warn ? 'badge-warning' : 'badge-success'
                    }`}
                  >
                    {pct}% used
                  </span>
                </div>

                <div className="progress-track" style={{ marginBottom: 8 }}>
                  <div
                    className="progress-fill"
                    style={{ width: `${Math.min(pct, 100)}%`, background: barColor }}
                  />
                </div>

                <div
                  className="tabular-nums"
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 12,
                    color: 'var(--text-secondary)',
                  }}
                >
                  <span>Spent: {formatExactCurrency(budget.spent)}</span>
                  <span>Limit: {formatExactCurrency(budget.limit)}</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Financial Goals</h2>
              <p className="card-subtitle">Track savings targets &amp; monthly contributions</p>
            </div>
            <Target size={18} color="var(--brand-primary)" />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {goals.map((goal) => {
              const pct = Math.round((goal.currentAmount / Math.max(goal.targetAmount, 1)) * 100);
              return (
                <div
                  key={goal.id}
                  style={{
                    padding: 14,
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 6,
                    }}
                  >
                    <strong>{goal.name}</strong>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleBoostGoal(goal.id)}
                    >
                      <TrendingUp size={13} /> +$100
                    </button>
                  </div>

                  <div className="progress-track" style={{ marginBottom: 8 }}>
                    <div
                      className="progress-fill"
                      style={{ width: `${Math.min(pct, 100)}%`, background: 'var(--brand-primary)' }}
                    />
                  </div>

                  <div
                    className="tabular-nums"
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: 12,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <span>
                      {formatCurrency(goal.currentAmount)} / {formatCurrency(goal.targetAmount)} ({pct}%)
                    </span>
                    <span>Target {formatDate(goal.targetDate)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Debt Management</h2>
              <p className="card-subtitle">Balances, APRs, and upcoming minimum payments</p>
            </div>
            <Landmark size={18} color="var(--brand-ai)" />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {debts.map((debt) => {
              const paidPct = Math.round(
                ((debt.originalAmount - debt.balance) / Math.max(debt.originalAmount, 1)) * 100
              );
              return (
                <div
                  key={debt.id}
                  style={{
                    padding: 14,
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 4,
                    }}
                  >
                    <div>
                      <strong>{debt.name}</strong>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {debt.lender} • Due {formatDate(debt.dueDate)}
                      </div>
                    </div>
                    <span
                      className={`badge ${debt.apr >= 15 ? 'badge-danger' : 'badge-info'}`}
                    >
                      {debt.apr}% APR
                    </span>
                  </div>

                  <div className="progress-track" style={{ margin: '10px 0 8px' }}>
                    <div
                      className="progress-fill"
                      style={{ width: `${Math.max(paidPct, 8)}%`, background: 'var(--brand-ai)' }}
                    />
                  </div>

                  <div
                    className="tabular-nums"
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: 12,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <span>Remaining: {formatCurrency(debt.balance)}</span>
                    <span>Min payment: {formatExactCurrency(debt.minimumPayment)}/mo</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {showBudgetModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <h2 className="card-title">Create Category Budget</h2>
            <form
              onSubmit={handleCreateBudget}
              style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
            >
              <div className="form-group">
                <label className="form-label" htmlFor="bud-cat">
                  Category
                </label>
                <input
                  id="bud-cat"
                  className="input"
                  placeholder="e.g. Travel or Entertainment"
                  value={budgetForm.category}
                  onChange={(e) => setBudgetForm({ ...budgetForm, category: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="bud-limit">
                  Monthly Limit ($)
                </label>
                <input
                  id="bud-limit"
                  type="number"
                  min="10"
                  className="input"
                  placeholder="250"
                  value={budgetForm.limit}
                  onChange={(e) => setBudgetForm({ ...budgetForm, limit: e.target.value })}
                  required
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowBudgetModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Budget
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Landmark,
  Plus,
  RotateCcw,
  Sparkles,
  Target,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { planningApi } from '../services/apiClient';
import { formatCurrency, formatDate, formatExactCurrency } from '../utils/formatters';

function createEmptyGoalForm() {
  return {
    name: '',
    targetAmount: '',
    currentAmount: '',
    monthlyContribution: '',
    targetDate: '',
  };
}

function createEmptyDebtForm() {
  return {
    name: '',
    lender: '',
    balance: '',
    originalAmount: '',
    apr: '',
    minimumPayment: '',
    dueDate: new Date().toISOString().slice(0, 10),
  };
}

export default function PlanningPage() {
  const [budgets, setBudgets] = useState([]);
  const [debts, setDebts] = useState([]);
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Budget modal
  const [showBudgetModal, setShowBudgetModal] = useState(false);
  const [budgetForm, setBudgetForm] = useState({ category: '', limit: '' });
  const [creatingBudget, setCreatingBudget] = useState(false);
  const [budgetError, setBudgetError] = useState('');

  // Goal modal & boost state
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [goalForm, setGoalForm] = useState(createEmptyGoalForm);
  const [creatingGoal, setCreatingGoal] = useState(false);
  const [goalError, setGoalError] = useState('');
  const [boostingGoalIds, setBoostingGoalIds] = useState({});

  // Debt modal & log payment modal
  const [showDebtModal, setShowDebtModal] = useState(false);
  const [debtForm, setDebtForm] = useState(createEmptyDebtForm);
  const [creatingDebt, setCreatingDebt] = useState(false);
  const [debtError, setDebtError] = useState('');

  const [paymentDebt, setPaymentDebt] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [recordingPayment, setRecordingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState('');

  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  const mountedRef = useRef(true);
  const loadingRef = useRef(false);
  const creatingBudgetRef = useRef(false);
  const creatingGoalRef = useRef(false);
  const creatingDebtRef = useRef(false);
  const recordingPaymentRef = useRef(false);
  const boostingGoalRef = useRef(new Set());

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadOverview = useCallback(async () => {
    if (loadingRef.current) return;

    loadingRef.current = true;
    setLoading(true);
    setLoadError('');

    try {
      const data = await planningApi.getOverview();
      if (!mountedRef.current) return;
      setBudgets(data?.budgets || []);
      setDebts(data?.debts || []);
      setGoals(data?.goals || []);
    } catch (err) {
      if (mountedRef.current) {
        setLoadError(err?.message || 'Unable to load planning data. Please try again.');
      }
    } finally {
      loadingRef.current = false;
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const openBudgetModal = () => {
    setBudgetError('');
    setShowBudgetModal(true);
  };

  const closeBudgetModal = () => {
    if (creatingBudgetRef.current) return;
    setBudgetError('');
    setShowBudgetModal(false);
  };

  const openGoalModal = () => {
    setGoalError('');
    setShowGoalModal(true);
  };

  const closeGoalModal = () => {
    if (creatingGoalRef.current) return;
    setGoalError('');
    setShowGoalModal(false);
  };

  const openDebtModal = () => {
    setDebtError('');
    setShowDebtModal(true);
  };

  const closeDebtModal = () => {
    if (creatingDebtRef.current) return;
    setDebtError('');
    setShowDebtModal(false);
  };

  const openPaymentModal = (debt) => {
    setPaymentError('');
    setPaymentDebt(debt);
    const defaultAmt = Math.min(
      Number(debt.balance) || 0,
      Number(debt.minimumPayment) || Number(debt.balance) || 0
    );
    setPaymentAmount(defaultAmt > 0 ? String(defaultAmt) : '');
  };

  const closePaymentModal = () => {
    if (recordingPaymentRef.current) return;
    setPaymentError('');
    setPaymentDebt(null);
    setPaymentAmount('');
  };

  const handleCreateBudget = async (e) => {
    e.preventDefault();
    if (creatingBudgetRef.current) return;

    const category = budgetForm.category.trim();
    const limit = Number(budgetForm.limit);
    if (!category) {
      setBudgetError('Please enter a budget category.');
      return;
    }
    if (!Number.isFinite(limit) || limit < 10) {
      setBudgetError('Monthly limit must be at least $10.');
      return;
    }

    creatingBudgetRef.current = true;
    setCreatingBudget(true);
    setBudgetError('');
    setActionError('');
    setActionSuccess('');

    try {
      const created = await planningApi.createBudget({ category, limit });
      if (!mountedRef.current) return;
      setBudgets((prev) => [...prev, created]);
      setBudgetForm({ category: '', limit: '' });
      setShowBudgetModal(false);
      setActionSuccess(`Budget "${created.category}" added.`);
    } catch (err) {
      if (mountedRef.current) {
        setBudgetError(err?.message || 'Unable to create budget. Please try again.');
      }
    } finally {
      creatingBudgetRef.current = false;
      if (mountedRef.current) {
        setCreatingBudget(false);
      }
    }
  };

  const handleCreateGoal = async (e) => {
    e.preventDefault();
    if (creatingGoalRef.current) return;

    const name = goalForm.name.trim();
    const targetAmount = Number(goalForm.targetAmount);
    const currentAmount = goalForm.currentAmount === '' ? 0 : Number(goalForm.currentAmount);
    const monthlyContribution =
      goalForm.monthlyContribution === '' ? 100 : Number(goalForm.monthlyContribution);

    if (name.length < 2) {
      setGoalError('Goal name must be at least 2 characters.');
      return;
    }
    if (!Number.isFinite(targetAmount) || targetAmount <= 0) {
      setGoalError('Target amount must be greater than 0.');
      return;
    }
    if (!Number.isFinite(currentAmount) || currentAmount < 0) {
      setGoalError('Current saved amount cannot be negative.');
      return;
    }
    if (!Number.isFinite(monthlyContribution) || monthlyContribution < 0) {
      setGoalError('Monthly contribution cannot be negative.');
      return;
    }
    if (!goalForm.targetDate) {
      setGoalError('Please choose a target date.');
      return;
    }

    creatingGoalRef.current = true;
    setCreatingGoal(true);
    setGoalError('');
    setActionError('');
    setActionSuccess('');

    try {
      const created = await planningApi.createGoal({
        name,
        targetAmount,
        currentAmount,
        monthlyContribution,
        targetDate: goalForm.targetDate,
      });
      if (!mountedRef.current) return;
      setGoals((prev) => [...prev, created]);
      setGoalForm(createEmptyGoalForm());
      setShowGoalModal(false);
      setActionSuccess(`Goal "${created.name}" created.`);
    } catch (err) {
      if (mountedRef.current) {
        setGoalError(err?.message || 'Unable to create goal. Please try again.');
      }
    } finally {
      creatingGoalRef.current = false;
      if (mountedRef.current) {
        setCreatingGoal(false);
      }
    }
  };

  const handleCreateDebt = async (e) => {
    e.preventDefault();
    if (creatingDebtRef.current) return;

    const name = debtForm.name.trim();
    const lender = debtForm.lender.trim();
    const balance = Number(debtForm.balance);
    const originalAmount =
      debtForm.originalAmount === '' ? balance : Number(debtForm.originalAmount);
    const apr = debtForm.apr === '' ? 0 : Number(debtForm.apr);
    const minimumPayment = debtForm.minimumPayment === '' ? 0 : Number(debtForm.minimumPayment);

    if (name.length < 2) {
      setDebtError('Debt name must be at least 2 characters.');
      return;
    }
    if (!lender) {
      setDebtError('Please enter a lender name.');
      return;
    }
    if (!Number.isFinite(balance) || balance <= 0) {
      setDebtError('Current balance must be greater than 0.');
      return;
    }
    if (!Number.isFinite(originalAmount) || originalAmount < balance) {
      setDebtError('Original amount must be at least the current balance.');
      return;
    }
    if (!Number.isFinite(apr) || apr < 0 || apr > 100) {
      setDebtError('APR must be between 0 and 100.');
      return;
    }
    if (!Number.isFinite(minimumPayment) || minimumPayment < 0) {
      setDebtError('Minimum payment cannot be negative.');
      return;
    }

    creatingDebtRef.current = true;
    setCreatingDebt(true);
    setDebtError('');
    setActionError('');
    setActionSuccess('');

    try {
      const created = await planningApi.createDebt({
        name,
        lender,
        balance,
        originalAmount,
        apr,
        minimumPayment,
        dueDate: debtForm.dueDate,
      });
      if (!mountedRef.current) return;
      setDebts((prev) => [...prev, created]);
      setDebtForm(createEmptyDebtForm());
      setShowDebtModal(false);
      setActionSuccess(`Debt "${created.name}" added.`);
    } catch (err) {
      if (mountedRef.current) {
        setDebtError(err?.message || 'Unable to add debt. Please try again.');
      }
    } finally {
      creatingDebtRef.current = false;
      if (mountedRef.current) {
        setCreatingDebt(false);
      }
    }
  };

  const handleLogPayment = async (e) => {
    e.preventDefault();
    if (!paymentDebt || recordingPaymentRef.current) return;

    const amount = Number(paymentAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setPaymentError('Enter a payment amount greater than 0.');
      return;
    }
    if (amount > Number(paymentDebt.balance)) {
      setPaymentError(
        `Payment cannot exceed the remaining balance (${formatExactCurrency(paymentDebt.balance)}).`
      );
      return;
    }

    recordingPaymentRef.current = true;
    setRecordingPayment(true);
    setPaymentError('');
    setActionError('');
    setActionSuccess('');

    try {
      const updated = await planningApi.payDebt(paymentDebt.id, amount);
      if (!mountedRef.current) return;
      if (updated) {
        setDebts((prev) => prev.map((d) => (d.id === paymentDebt.id ? updated : d)));
        setActionSuccess(
          `Logged ${formatExactCurrency(amount)} payment toward "${updated.name}".`
        );
      }
      setPaymentDebt(null);
      setPaymentAmount('');
    } catch (err) {
      if (mountedRef.current) {
        setPaymentError(err?.message || 'Unable to log payment. Please try again.');
      }
    } finally {
      recordingPaymentRef.current = false;
      if (mountedRef.current) {
        setRecordingPayment(false);
      }
    }
  };

  const handleBoostGoal = async (goalId) => {
    if (boostingGoalRef.current.has(goalId)) return;

    boostingGoalRef.current.add(goalId);
    setBoostingGoalIds((prev) => ({ ...prev, [goalId]: true }));
    setActionError('');
    setActionSuccess('');

    try {
      const updated = await planningApi.contributeGoal(goalId, 100);
      if (!mountedRef.current) return;
      if (updated) {
        setGoals((prev) => prev.map((g) => (g.id === goalId ? updated : g)));
        setActionSuccess(`Added $100 contribution to "${updated.name}".`);
      }
    } catch (err) {
      if (mountedRef.current) {
        setActionError(
          `Could not update goal contribution: ${err?.message || 'Please try again.'}`
        );
      }
    } finally {
      boostingGoalRef.current.delete(goalId);
      if (mountedRef.current) {
        setBoostingGoalIds((prev) => {
          const next = { ...prev };
          delete next[goalId];
          return next;
        });
      }
    }
  };

  const recommendation = useMemo(() => {
    const overBudgets = budgets
      .filter((b) => b.limit > 0 && b.spent > b.limit)
      .sort((a, b) => b.spent / b.limit - a.spent / a.limit);
    const topOver = overBudgets[0];
    const overrunPct = topOver
      ? (((topOver.spent - topOver.limit) / topOver.limit) * 100).toFixed(1)
      : null;
    const activeDebts = debts.filter((d) => Number(d.balance) > 0);
    const topDebt = [...activeDebts].sort((a, b) => b.apr - a.apr)[0] || null;
    const annualInterest = topDebt
      ? Math.round(topDebt.balance * (topDebt.apr / 100))
      : null;
    return { topOver, overrunPct, topDebt, annualInterest };
  }, [budgets, debts]);

  if (loading) {
    return (
      <div
        className="card"
        role="status"
        aria-live="polite"
        style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}
      >
        Loading your budgets, debts, and goals...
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
          <span>Could not load planning overview: {loadError}</span>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={loadOverview}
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
      {actionError && (
        <div
          className="alert-banner alert-danger"
          role="alert"
          style={{ alignItems: 'center', justifyContent: 'space-between' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <AlertCircle size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setActionError('')}
          >
            Dismiss
          </button>
        </div>
      )}

      {actionSuccess && (
        <div
          className="alert-banner alert-success"
          role="status"
          style={{ alignItems: 'center', justifyContent: 'space-between' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <CheckCircle2 size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
            <span>{actionSuccess}</span>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setActionSuccess('')}
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="alert-banner alert-ai">
        <Sparkles size={20} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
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
            onClick={openBudgetModal}
          >
            <Plus size={14} aria-hidden="true" /> New Budget
          </button>
        </div>

        {budgets.length === 0 ? (
          <div style={{ fontSize: 13, color: 'var(--text-muted)', padding: '12px 0' }}>
            No monthly budgets configured yet.
          </div>
        ) : (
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
        )}
      </section>

      <section className="grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Financial Goals</h2>
              <p className="card-subtitle">Track savings targets &amp; monthly contributions</p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Target size={18} color="var(--brand-primary)" aria-hidden="true" />
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={openGoalModal}
              >
                <Plus size={14} aria-hidden="true" /> New Goal
              </button>
            </div>
          </div>

          {goals.length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--text-muted)', padding: '12px 0' }}>
              No financial goals tracked yet.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {goals.map((goal) => {
                const pct = Math.round((goal.currentAmount / Math.max(goal.targetAmount, 1)) * 100);
                const isBoosting = Boolean(boostingGoalIds[goal.id]);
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
                        gap: 8,
                        flexWrap: 'wrap',
                        marginBottom: 6,
                      }}
                    >
                      <strong>{goal.name}</strong>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleBoostGoal(goal.id)}
                        disabled={isBoosting}
                        aria-label={`Boost ${goal.name} by $100`}
                      >
                        <TrendingUp size={13} aria-hidden="true" />
                        <span>{isBoosting ? 'Saving...' : '+$100'}</span>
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
                        gap: 8,
                        flexWrap: 'wrap',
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
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Debt Management</h2>
              <p className="card-subtitle">Balances, APRs, and upcoming minimum payments</p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Landmark size={18} color="var(--brand-ai)" aria-hidden="true" />
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={openDebtModal}
              >
                <Plus size={14} aria-hidden="true" /> New Debt
              </button>
            </div>
          </div>

          {debts.length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--text-muted)', padding: '12px 0' }}>
              No debts tracked yet.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {debts.map((debt) => {
                const paidPct = Math.round(
                  ((debt.originalAmount - debt.balance) / Math.max(debt.originalAmount, 1)) * 100
                );
                const isPaidOff = Number(debt.balance) <= 0;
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
                        gap: 8,
                        flexWrap: 'wrap',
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
                        className={`badge ${
                          isPaidOff
                            ? 'badge-success'
                            : debt.apr >= 15
                            ? 'badge-danger'
                            : 'badge-info'
                        }`}
                      >
                        {isPaidOff ? 'Paid Off' : `${debt.apr}% APR`}
                      </span>
                    </div>

                    <div className="progress-track" style={{ margin: '10px 0 8px' }}>
                      <div
                        className="progress-fill"
                        style={{
                          width: `${isPaidOff ? 100 : Math.max(paidPct, 8)}%`,
                          background: isPaidOff ? 'var(--color-success)' : 'var(--brand-ai)',
                        }}
                      />
                    </div>

                    <div
                      className="tabular-nums"
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                        flexWrap: 'wrap',
                        fontSize: 12,
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <span>
                        Remaining: {formatCurrency(debt.balance)} • Min:{' '}
                        {formatExactCurrency(debt.minimumPayment)}/mo
                      </span>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => openPaymentModal(debt)}
                        disabled={isPaidOff}
                        aria-label={`Log payment for ${debt.name}`}
                      >
                        <Wallet size={13} aria-hidden="true" />
                        <span>{isPaidOff ? 'Paid Off' : 'Log Payment'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {showBudgetModal && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Create Category Budget"
        >
          <div className="modal-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 className="card-title">Create Category Budget</h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={closeBudgetModal}
                disabled={creatingBudget}
              >
                Close
              </button>
            </div>

            {budgetError && (
              <div className="alert-banner alert-danger" role="alert" style={{ padding: 10 }}>
                <AlertCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
                <span style={{ fontSize: 13 }}>{budgetError}</span>
              </div>
            )}

            <form
              onSubmit={handleCreateBudget}
              noValidate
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
                  disabled={creatingBudget}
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
                  disabled={creatingBudget}
                  required
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={closeBudgetModal}
                  disabled={creatingBudget}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={creatingBudget}>
                  {creatingBudget ? 'Saving...' : 'Save Budget'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showGoalModal && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Create Financial Goal"
        >
          <div className="modal-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 className="card-title">Create Financial Goal</h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={closeGoalModal}
                disabled={creatingGoal}
              >
                Close
              </button>
            </div>

            {goalError && (
              <div className="alert-banner alert-danger" role="alert" style={{ padding: 10 }}>
                <AlertCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
                <span style={{ fontSize: 13 }}>{goalError}</span>
              </div>
            )}

            <form
              onSubmit={handleCreateGoal}
              noValidate
              style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
            >
              <div className="form-group">
                <label className="form-label" htmlFor="goal-name">
                  Goal Name
                </label>
                <input
                  id="goal-name"
                  className="input"
                  placeholder="e.g. Home Down Payment"
                  value={goalForm.name}
                  onChange={(e) => setGoalForm({ ...goalForm, name: e.target.value })}
                  disabled={creatingGoal}
                  required
                />
              </div>

              <div className="grid-2" style={{ gap: 12 }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="goal-target">
                    Target Amount ($)
                  </label>
                  <input
                    id="goal-target"
                    type="number"
                    min="1"
                    step="0.01"
                    className="input"
                    placeholder="5000"
                    value={goalForm.targetAmount}
                    onChange={(e) => setGoalForm({ ...goalForm, targetAmount: e.target.value })}
                    disabled={creatingGoal}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="goal-current">
                    Current Saved ($)
                  </label>
                  <input
                    id="goal-current"
                    type="number"
                    min="0"
                    step="0.01"
                    className="input"
                    placeholder="0"
                    value={goalForm.currentAmount}
                    onChange={(e) => setGoalForm({ ...goalForm, currentAmount: e.target.value })}
                    disabled={creatingGoal}
                  />
                </div>
              </div>

              <div className="grid-2" style={{ gap: 12 }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="goal-monthly">
                    Monthly Contribution ($)
                  </label>
                  <input
                    id="goal-monthly"
                    type="number"
                    min="0"
                    step="1"
                    className="input"
                    placeholder="250"
                    value={goalForm.monthlyContribution}
                    onChange={(e) =>
                      setGoalForm({ ...goalForm, monthlyContribution: e.target.value })
                    }
                    disabled={creatingGoal}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="goal-date">
                    Target Date
                  </label>
                  <input
                    id="goal-date"
                    type="date"
                    className="input"
                    value={goalForm.targetDate}
                    onChange={(e) => setGoalForm({ ...goalForm, targetDate: e.target.value })}
                    disabled={creatingGoal}
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={closeGoalModal}
                  disabled={creatingGoal}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={creatingGoal}>
                  {creatingGoal ? 'Saving Goal...' : 'Save Goal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showDebtModal && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Add Debt Account"
        >
          <div className="modal-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 className="card-title">Add Debt Account</h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={closeDebtModal}
                disabled={creatingDebt}
              >
                Close
              </button>
            </div>

            {debtError && (
              <div className="alert-banner alert-danger" role="alert" style={{ padding: 10 }}>
                <AlertCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
                <span style={{ fontSize: 13 }}>{debtError}</span>
              </div>
            )}

            <form
              onSubmit={handleCreateDebt}
              noValidate
              style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
            >
              <div className="grid-2" style={{ gap: 12 }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="debt-name">
                    Debt Name
                  </label>
                  <input
                    id="debt-name"
                    className="input"
                    placeholder="e.g. Auto Loan"
                    value={debtForm.name}
                    onChange={(e) => setDebtForm({ ...debtForm, name: e.target.value })}
                    disabled={creatingDebt}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="debt-lender">
                    Lender
                  </label>
                  <input
                    id="debt-lender"
                    className="input"
                    placeholder="e.g. Ally Bank"
                    value={debtForm.lender}
                    onChange={(e) => setDebtForm({ ...debtForm, lender: e.target.value })}
                    disabled={creatingDebt}
                    required
                  />
                </div>
              </div>

              <div className="grid-2" style={{ gap: 12 }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="debt-balance">
                    Current Balance ($)
                  </label>
                  <input
                    id="debt-balance"
                    type="number"
                    min="0.01"
                    step="0.01"
                    className="input"
                    placeholder="3500"
                    value={debtForm.balance}
                    onChange={(e) => setDebtForm({ ...debtForm, balance: e.target.value })}
                    disabled={creatingDebt}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="debt-original">
                    Original Amount ($)
                  </label>
                  <input
                    id="debt-original"
                    type="number"
                    min="0.01"
                    step="0.01"
                    className="input"
                    placeholder="Optional"
                    value={debtForm.originalAmount}
                    onChange={(e) => setDebtForm({ ...debtForm, originalAmount: e.target.value })}
                    disabled={creatingDebt}
                  />
                </div>
              </div>

              <div className="grid-3" style={{ gap: 12 }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="debt-apr">
                    APR (%)
                  </label>
                  <input
                    id="debt-apr"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    className="input"
                    placeholder="6.5"
                    value={debtForm.apr}
                    onChange={(e) => setDebtForm({ ...debtForm, apr: e.target.value })}
                    disabled={creatingDebt}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="debt-min-payment">
                    Min Payment ($)
                  </label>
                  <input
                    id="debt-min-payment"
                    type="number"
                    min="0"
                    step="0.01"
                    className="input"
                    placeholder="120"
                    value={debtForm.minimumPayment}
                    onChange={(e) => setDebtForm({ ...debtForm, minimumPayment: e.target.value })}
                    disabled={creatingDebt}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="debt-due-date">
                    Next Due Date
                  </label>
                  <input
                    id="debt-due-date"
                    type="date"
                    className="input"
                    value={debtForm.dueDate}
                    onChange={(e) => setDebtForm({ ...debtForm, dueDate: e.target.value })}
                    disabled={creatingDebt}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={closeDebtModal}
                  disabled={creatingDebt}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={creatingDebt}>
                  {creatingDebt ? 'Saving Debt...' : 'Save Debt'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {paymentDebt && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Log Debt Payment"
        >
          <div className="modal-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h2 className="card-title">Log Debt Payment</h2>
                <p className="card-subtitle">
                  {paymentDebt.name} • Remaining: {formatExactCurrency(paymentDebt.balance)}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={closePaymentModal}
                disabled={recordingPayment}
              >
                Close
              </button>
            </div>

            {paymentError && (
              <div className="alert-banner alert-danger" role="alert" style={{ padding: 10 }}>
                <AlertCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
                <span style={{ fontSize: 13 }}>{paymentError}</span>
              </div>
            )}

            <form
              onSubmit={handleLogPayment}
              noValidate
              style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
            >
              <div className="form-group">
                <label className="form-label" htmlFor="debt-payment-amount">
                  Payment Amount ($)
                </label>
                <input
                  id="debt-payment-amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  className="input"
                  placeholder="0.00"
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  disabled={recordingPayment}
                  required
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={closePaymentModal}
                  disabled={recordingPayment}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={recordingPayment}>
                  {recordingPayment ? 'Recording...' : 'Record Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

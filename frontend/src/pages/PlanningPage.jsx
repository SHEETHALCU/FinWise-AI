import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Landmark,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { planningApi } from '../services/apiClient';
import { getLocalDateString } from '../utils/finance';
import {
  formatCurrency,
  formatDate,
  formatExactCurrency,
  getCurrencySymbol,
} from '../utils/formatters';

const BUDGET_CATEGORY_SUGGESTIONS = [
  'Groceries',
  'Dining',
  'Subscriptions',
  'Housing',
  'Transport',
  'Utilities',
];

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
    dueDate: getLocalDateString(),
  };
}

export default function PlanningPage() {
  const { currency } = useAuth();
  const currencySymbol = getCurrencySymbol(currency);
  const [budgets, setBudgets] = useState([]);
  const [debts, setDebts] = useState([]);
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Budget modal
  const [showBudgetModal, setShowBudgetModal] = useState(false);
  const [editingBudget, setEditingBudget] = useState(null);
  const [budgetForm, setBudgetForm] = useState({ category: '', limit: '' });
  const [creatingBudget, setCreatingBudget] = useState(false);
  const [budgetError, setBudgetError] = useState('');

  // Goal modal, contribute modal & boost state
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);
  const [goalForm, setGoalForm] = useState(createEmptyGoalForm);
  const [creatingGoal, setCreatingGoal] = useState(false);
  const [goalError, setGoalError] = useState('');
  const [boostingGoalIds, setBoostingGoalIds] = useState({});

  const [contributingGoal, setContributingGoal] = useState(null);
  const [contributionAmount, setContributionAmount] = useState('');
  const [recordingContribution, setRecordingContribution] = useState(false);
  const [contributionError, setContributionError] = useState('');

  // Debt modal & log payment modal
  const [showDebtModal, setShowDebtModal] = useState(false);
  const [editingDebt, setEditingDebt] = useState(null);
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
  const recordingContributionRef = useRef(false);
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
    setEditingBudget(null);
    setBudgetForm({ category: '', limit: '' });
    setShowBudgetModal(true);
  };

  const openEditBudgetModal = (budget) => {
    setBudgetError('');
    setEditingBudget(budget);
    setBudgetForm({
      category: budget.category || '',
      limit: budget.limit !== undefined && budget.limit !== null ? String(budget.limit) : '',
    });
    setShowBudgetModal(true);
  };

  const closeBudgetModal = () => {
    if (creatingBudgetRef.current) return;
    setBudgetError('');
    setEditingBudget(null);
    setShowBudgetModal(false);
  };

  const openGoalModal = () => {
    setGoalError('');
    setEditingGoal(null);
    setGoalForm(createEmptyGoalForm());
    setShowGoalModal(true);
  };

  const openEditGoalModal = (goal) => {
    setGoalError('');
    setEditingGoal(goal);
    setGoalForm({
      name: goal.name || '',
      targetAmount: goal.targetAmount !== undefined && goal.targetAmount !== null ? String(goal.targetAmount) : '',
      currentAmount: goal.currentAmount !== undefined && goal.currentAmount !== null ? String(goal.currentAmount) : '0',
      monthlyContribution:
        goal.monthlyContribution !== undefined && goal.monthlyContribution !== null
          ? String(goal.monthlyContribution)
          : '0',
      targetDate: goal.targetDate || '',
    });
    setShowGoalModal(true);
  };

  const closeGoalModal = () => {
    if (creatingGoalRef.current) return;
    setGoalError('');
    setEditingGoal(null);
    setShowGoalModal(false);
  };

  const openContributionModal = (goal) => {
    setContributionError('');
    setContributingGoal(goal);
    const remaining = Math.max(0, (Number(goal.targetAmount) || 0) - (Number(goal.currentAmount) || 0));
    const defaultAmt = Math.min(remaining, Number(goal.monthlyContribution) || 100);
    setContributionAmount(defaultAmt > 0 ? String(defaultAmt) : '');
  };

  const closeContributionModal = () => {
    if (recordingContributionRef.current) return;
    setContributionError('');
    setContributingGoal(null);
    setContributionAmount('');
  };

  const openDebtModal = () => {
    setDebtError('');
    setEditingDebt(null);
    setDebtForm(createEmptyDebtForm());
    setShowDebtModal(true);
  };

  const openEditDebtModal = (debt) => {
    setDebtError('');
    setEditingDebt(debt);
    setDebtForm({
      name: debt.name || '',
      lender: debt.lender || '',
      balance: debt.balance !== undefined && debt.balance !== null ? String(debt.balance) : '0',
      originalAmount:
        debt.originalAmount !== undefined && debt.originalAmount !== null
          ? String(debt.originalAmount)
          : '',
      apr: debt.apr !== undefined && debt.apr !== null ? String(debt.apr) : '0',
      minimumPayment:
        debt.minimumPayment !== undefined && debt.minimumPayment !== null
          ? String(debt.minimumPayment)
          : '0',
      dueDate: debt.dueDate || getLocalDateString(),
    });
    setShowDebtModal(true);
  };

  const closeDebtModal = () => {
    if (creatingDebtRef.current) return;
    setDebtError('');
    setEditingDebt(null);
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

  const handleSaveBudget = async (e) => {
    e.preventDefault();
    if (creatingBudgetRef.current) return;

    const category = budgetForm.category.trim();
    const limit = Number(budgetForm.limit);
    if (!category) {
      setBudgetError('Please enter a budget category.');
      return;
    }
    if (!Number.isFinite(limit) || limit <= 0) {
      setBudgetError('Monthly limit must be greater than 0.');
      return;
    }

    creatingBudgetRef.current = true;
    setCreatingBudget(true);
    setBudgetError('');
    setActionError('');
    setActionSuccess('');

    try {
      if (editingBudget) {
        const updated = await planningApi.updateBudget(editingBudget.id, {
          category,
          limit,
          periodKey: editingBudget.periodKey,
          period: editingBudget.period,
        });
        if (!mountedRef.current) return;
        setBudgets((prev) => prev.map((b) => (b.id === editingBudget.id ? updated : b)));
        setActionSuccess(`Budget "${updated.category}" updated.`);
      } else {
        const created = await planningApi.createBudget({ category, limit });
        if (!mountedRef.current) return;
        setBudgets((prev) => [...prev, created]);
        setActionSuccess(`Budget "${created.category}" added.`);
      }
      setBudgetForm({ category: '', limit: '' });
      setEditingBudget(null);
      setShowBudgetModal(false);
    } catch (err) {
      if (mountedRef.current) {
        setBudgetError(err?.message || 'Unable to save budget. Please try again.');
      }
    } finally {
      creatingBudgetRef.current = false;
      if (mountedRef.current) {
        setCreatingBudget(false);
      }
    }
  };

  const handleSaveGoal = async (e) => {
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
    if (currentAmount > targetAmount) {
      setGoalError('Current saved amount cannot exceed the target amount.');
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
      const payload = {
        name,
        targetAmount,
        currentAmount,
        monthlyContribution,
        targetDate: goalForm.targetDate,
      };
      if (editingGoal) {
        const updated = await planningApi.updateGoal(editingGoal.id, payload);
        if (!mountedRef.current) return;
        setGoals((prev) => prev.map((g) => (g.id === editingGoal.id ? updated : g)));
        setActionSuccess(`Goal "${updated.name}" updated.`);
      } else {
        const created = await planningApi.createGoal(payload);
        if (!mountedRef.current) return;
        setGoals((prev) => [...prev, created]);
        setActionSuccess(`Goal "${created.name}" created.`);
      }
      setGoalForm(createEmptyGoalForm());
      setEditingGoal(null);
      setShowGoalModal(false);
    } catch (err) {
      if (mountedRef.current) {
        setGoalError(err?.message || 'Unable to save goal. Please try again.');
      }
    } finally {
      creatingGoalRef.current = false;
      if (mountedRef.current) {
        setCreatingGoal(false);
      }
    }
  };

  const handleLogContribution = async (e) => {
    e.preventDefault();
    if (!contributingGoal || recordingContributionRef.current) return;

    const amount = Number(contributionAmount);
    const remainingTarget = Math.max(
      0,
      (Number(contributingGoal.targetAmount) || 0) - (Number(contributingGoal.currentAmount) || 0)
    );
    if (!Number.isFinite(amount) || amount <= 0) {
      setContributionError('Contribution amount must be greater than 0.');
      return;
    }
    if (amount > remainingTarget) {
      setContributionError(
        `Contribution cannot exceed the remaining target (${formatExactCurrency(remainingTarget, currency)}).`
      );
      return;
    }

    recordingContributionRef.current = true;
    setRecordingContribution(true);
    setContributionError('');
    setActionError('');
    setActionSuccess('');

    try {
      const updated = await planningApi.contributeGoal(
        contributingGoal.id,
        amount,
        contributingGoal
      );
      if (!mountedRef.current) return;
      if (updated) {
        setGoals((prev) => prev.map((g) => (g.id === contributingGoal.id ? updated : g)));
        setActionSuccess(
          `Added ${formatExactCurrency(amount, currency)} contribution to "${updated.name}".`
        );
      }
      setContributingGoal(null);
      setContributionAmount('');
    } catch (err) {
      if (mountedRef.current) {
        setContributionError(err?.message || 'Unable to record contribution. Please try again.');
      }
    } finally {
      recordingContributionRef.current = false;
      if (mountedRef.current) {
        setRecordingContribution(false);
      }
    }
  };

  const handleSaveDebt = async (e) => {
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
    if (!Number.isFinite(balance) || (editingDebt ? balance < 0 : balance <= 0)) {
      setDebtError(
        editingDebt ? 'Current balance cannot be negative.' : 'Current balance must be greater than 0.'
      );
      return;
    }
    if (!Number.isFinite(originalAmount) || originalAmount <= 0 || originalAmount < balance) {
      setDebtError('Original amount must be positive and at least the current balance.');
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
      const payload = {
        name,
        lender,
        balance,
        originalAmount,
        apr,
        minimumPayment,
        dueDate: debtForm.dueDate,
      };
      if (editingDebt) {
        const updated = await planningApi.updateDebt(editingDebt.id, payload);
        if (!mountedRef.current) return;
        setDebts((prev) => prev.map((d) => (d.id === editingDebt.id ? updated : d)));
        setActionSuccess(`Debt "${updated.name}" updated.`);
      } else {
        const created = await planningApi.createDebt(payload);
        if (!mountedRef.current) return;
        setDebts((prev) => [...prev, created]);
        setActionSuccess(`Debt "${created.name}" added.`);
      }
      setDebtForm(createEmptyDebtForm());
      setEditingDebt(null);
      setShowDebtModal(false);
    } catch (err) {
      if (mountedRef.current) {
        setDebtError(err?.message || 'Unable to save debt. Please try again.');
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
        `Payment cannot exceed the remaining balance (${formatExactCurrency(paymentDebt.balance, currency)}).`
      );
      return;
    }

    recordingPaymentRef.current = true;
    setRecordingPayment(true);
    setPaymentError('');
    setActionError('');
    setActionSuccess('');

    try {
      const updated = await planningApi.payDebt(paymentDebt.id, amount, paymentDebt);
      if (!mountedRef.current) return;
      if (updated) {
        setDebts((prev) => prev.map((d) => (d.id === paymentDebt.id ? updated : d)));
        setActionSuccess(
          `Logged ${formatExactCurrency(amount, currency)} payment toward "${updated.name}".`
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

    const existingGoal = goals.find((g) => g.id === goalId) || null;
    if (existingGoal) {
      const targetAmt = Number(existingGoal.targetAmount) || 0;
      const currentAmt = Number(existingGoal.currentAmount) || 0;
      if (targetAmt <= 0 || currentAmt >= targetAmt) return;
    }
    boostingGoalRef.current.add(goalId);
    setBoostingGoalIds((prev) => ({ ...prev, [goalId]: true }));
    setActionError('');
    setActionSuccess('');

    try {
      const prevCurrent = Number(existingGoal?.currentAmount) || 0;
      const updated = await planningApi.contributeGoal(goalId, 100, existingGoal);
      if (!mountedRef.current) return;
      if (updated) {
        setGoals((prev) => prev.map((g) => (g.id === goalId ? updated : g)));
        const delta = Math.max(0, Math.round(((Number(updated.currentAmount) || 0) - prevCurrent) * 100) / 100);
        const addedLabel = formatExactCurrency(delta > 0 ? delta : 100, currency);
        setActionSuccess(`Added ${addedLabel} contribution to "${updated.name}".`);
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

  const handleDeleteBudget = async (budget) => {
    setActionError('');
    setActionSuccess('');
    try {
      await planningApi.deleteBudget(budget.id);
      if (!mountedRef.current) return;
      setBudgets((prev) => prev.filter((b) => b.id !== budget.id));
      setActionSuccess(`Budget "${budget.category}" deleted.`);
    } catch (err) {
      if (mountedRef.current) {
        setActionError(err?.message || 'Unable to delete budget.');
      }
    }
  };

  const handleDeleteGoal = async (goal) => {
    setActionError('');
    setActionSuccess('');
    try {
      await planningApi.deleteGoal(goal.id);
      if (!mountedRef.current) return;
      setGoals((prev) => prev.filter((g) => g.id !== goal.id));
      setActionSuccess(`Goal "${goal.name}" deleted.`);
    } catch (err) {
      if (mountedRef.current) {
        setActionError(err?.message || 'Unable to delete goal.');
      }
    }
  };

  const handleDeleteDebt = async (debt) => {
    setActionError('');
    setActionSuccess('');
    try {
      await planningApi.deleteDebt(debt.id);
      if (!mountedRef.current) return;
      setDebts((prev) => prev.filter((d) => d.id !== debt.id));
      setActionSuccess(`Debt "${debt.name}" deleted.`);
    } catch (err) {
      if (mountedRef.current) {
        setActionError(err?.message || 'Unable to delete debt.');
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
          {recommendation.topDebt ? (
            <>
              , and your <em>{recommendation.topDebt.name}</em> carries a{' '}
              {recommendation.topDebt.apr}% APR (~{formatCurrency(recommendation.annualInterest, currency)}/yr
              interest at current balance). Redirecting subscription savings here accelerates payoff.
            </>
          ) : (
            '.'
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
              const limit = Number(budget.limit) || 0;
              const spent = Number(budget.spent) || 0;
              const remaining = limit - spent;
              const pct = limit > 0 ? Math.round((spent / limit) * 100) : (spent > 0 ? 100 : 0);
              const over = spent > limit;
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
                    <div>
                      <strong>{budget.category}</strong>
                      {budget.period && (
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          {budget.period}
                        </div>
                      )}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <span
                        className={`badge ${
                          over ? 'badge-danger' : warn ? 'badge-warning' : 'badge-success'
                        }`}
                      >
                        {pct}% used
                      </span>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => openEditBudgetModal(budget)}
                        aria-label={`Edit ${budget.category} budget`}
                      >
                        <Pencil size={13} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => handleDeleteBudget(budget)}
                        aria-label={`Delete ${budget.category} budget`}
                      >
                        <Trash2 size={13} aria-hidden="true" />
                      </button>
                    </div>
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
                      gap: 8,
                      flexWrap: 'wrap',
                      fontSize: 12,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <span>Spent: {formatExactCurrency(spent, currency)}</span>
                    <span
                      style={{
                        color: over ? 'var(--color-danger)' : 'var(--color-success)',
                        fontWeight: 600,
                      }}
                    >
                      {over
                        ? `Over by ${formatExactCurrency(Math.abs(remaining), currency)}`
                        : `Remaining: ${formatExactCurrency(remaining, currency)}`}
                    </span>
                    <span>Limit: {formatExactCurrency(limit, currency)}</span>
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
                const targetAmt = Number(goal.targetAmount) || 0;
                const currentAmt = Number(goal.currentAmount) || 0;
                const pct =
                  targetAmt > 0 ? Math.min(100, Math.round((currentAmt / targetAmt) * 100)) : 0;
                const isBoosting = Boolean(boostingGoalIds[goal.id]);
                const isGoalComplete = targetAmt <= 0 || currentAmt >= targetAmt;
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
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => openContributionModal(goal)}
                          disabled={isBoosting || isGoalComplete}
                          aria-label={`Contribute to ${goal.name}`}
                        >
                          <Plus size={13} aria-hidden="true" />
                          <span>Contribute</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleBoostGoal(goal.id)}
                          disabled={isBoosting || isGoalComplete}
                          aria-label={`Boost ${goal.name} by ${currencySymbol}100`}
                        >
                          <TrendingUp size={13} aria-hidden="true" />
                          <span>
                            {isBoosting
                              ? 'Saving...'
                              : isGoalComplete
                              ? 'Completed'
                              : `+${currencySymbol}100`}
                          </span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => openEditGoalModal(goal)}
                          aria-label={`Edit ${goal.name}`}
                        >
                          <Pencil size={13} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => handleDeleteGoal(goal)}
                          aria-label={`Delete ${goal.name}`}
                        >
                          <Trash2 size={13} aria-hidden="true" />
                        </button>
                      </div>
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
                        {formatCurrency(goal.currentAmount, currency)} / {formatCurrency(goal.targetAmount, currency)} ({pct}%)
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
                const paidPct = Math.min(
                  100,
                  Math.max(
                    0,
                    Math.round(
                      ((debt.originalAmount - debt.balance) / Math.max(debt.originalAmount, 1)) * 100
                    )
                  )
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
                        Remaining: {formatCurrency(debt.balance, currency)} • Min:{' '}
                        {formatExactCurrency(debt.minimumPayment, currency)}/mo
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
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
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => openEditDebtModal(debt)}
                          aria-label={`Edit ${debt.name}`}
                        >
                          <Pencil size={13} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => handleDeleteDebt(debt)}
                          aria-label={`Delete ${debt.name}`}
                        >
                          <Trash2 size={13} aria-hidden="true" />
                        </button>
                      </div>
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
          aria-label={editingBudget ? 'Edit Category Budget' : 'Create Category Budget'}
        >
          <div className="modal-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 className="card-title">
                {editingBudget ? 'Edit Category Budget' : 'Create Category Budget'}
              </h2>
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
              onSubmit={handleSaveBudget}
              noValidate
              style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
            >
              <div className="form-group">
                <label className="form-label" htmlFor="bud-cat">
                  Category
                </label>
                <input
                  id="bud-cat"
                  list="budget-category-list"
                  className="input"
                  placeholder="e.g. Groceries, Travel, or Entertainment"
                  value={budgetForm.category}
                  onChange={(e) => setBudgetForm({ ...budgetForm, category: e.target.value })}
                  disabled={creatingBudget}
                  required
                />
                <datalist id="budget-category-list">
                  {BUDGET_CATEGORY_SUGGESTIONS.map((cat) => (
                    <option key={cat} value={cat} />
                  ))}
                </datalist>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="bud-limit">
                  Monthly Limit ({currencySymbol})
                </label>
                <input
                  id="bud-limit"
                  type="number"
                  min="0.01"
                  step="0.01"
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
          aria-label={editingGoal ? 'Edit Financial Goal' : 'Create Financial Goal'}
        >
          <div className="modal-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 className="card-title">
                {editingGoal ? 'Edit Financial Goal' : 'Create Financial Goal'}
              </h2>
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
              onSubmit={handleSaveGoal}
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
                    Target Amount ({currencySymbol})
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
                    Current Saved ({currencySymbol})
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
                    Monthly Contribution ({currencySymbol})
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
          aria-label={editingDebt ? 'Edit Debt Account' : 'Add Debt Account'}
        >
          <div className="modal-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 className="card-title">
                {editingDebt ? 'Edit Debt Account' : 'Add Debt Account'}
              </h2>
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
              onSubmit={handleSaveDebt}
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
                    Current Balance ({currencySymbol})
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
                    Original Amount ({currencySymbol})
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
                    Min Payment ({currencySymbol})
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

      {contributingGoal && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Contribute to Financial Goal"
        >
          <div className="modal-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h2 className="card-title">Add Goal Contribution</h2>
                <p className="card-subtitle">
                  {contributingGoal.name} • Saved:{' '}
                  {formatExactCurrency(contributingGoal.currentAmount, currency)} /{' '}
                  {formatExactCurrency(contributingGoal.targetAmount, currency)}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={closeContributionModal}
                disabled={recordingContribution}
              >
                Close
              </button>
            </div>

            {contributionError && (
              <div className="alert-banner alert-danger" role="alert" style={{ padding: 10 }}>
                <AlertCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
                <span style={{ fontSize: 13 }}>{contributionError}</span>
              </div>
            )}

            <form
              onSubmit={handleLogContribution}
              noValidate
              style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
            >
              <div className="form-group">
                <label className="form-label" htmlFor="goal-contribution-amount">
                  Contribution Amount ({currencySymbol})
                </label>
                <input
                  id="goal-contribution-amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  className="input"
                  placeholder="0.00"
                  value={contributionAmount}
                  onChange={(e) => setContributionAmount(e.target.value)}
                  disabled={recordingContribution}
                  required
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={closeContributionModal}
                  disabled={recordingContribution}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={recordingContribution}
                >
                  {recordingContribution ? 'Saving...' : 'Add Contribution'}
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
                  {paymentDebt.name} • Remaining: {formatExactCurrency(paymentDebt.balance, currency)}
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
                  Payment Amount ({currencySymbol})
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

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  CreditCard,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { planningApi, subscriptionsApi } from '../services/apiClient';
import {
  advanceDateByCycle,
  calculateSubscriptionSummary,
  getLocalDateString,
  isSubscriptionPaidForCurrentCycle,
} from '../utils/finance';
import {
  daysUntil,
  formatDate,
  formatExactCurrency,
  formatInsightCurrency,
  getCurrencySymbol,
} from '../utils/formatters';

const DEFAULT_SUB_CATEGORIES = [
  'Subscriptions',
  'Entertainment',
  'Productivity',
  'Cloud',
  'Music',
  'Health & Fitness',
  'Utilities',
];

const BILLING_CYCLES = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'biweekly', label: 'Biweekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'yearly', label: 'Yearly' },
];

function createEmptySubForm() {
  const startDate = getLocalDateString();
  return {
    name: '',
    category: 'Subscriptions',
    amount: '',
    billingCycle: 'monthly',
    startDate,
    nextRenewalDate: advanceDateByCycle(startDate, 'monthly'),
  };
}

const STATUS_FILTERS = [
  { key: 'all', label: 'All Plans' },
  { key: 'attention', label: 'Needs Attention' },
  { key: 'active', label: 'Active' },
  { key: 'cancelled', label: 'Cancelled' },
];

export default function SubscriptionsPage() {
  const { currency } = useAuth();
  const currencySymbol = getCurrencySymbol(currency);
  const [subscriptions, setSubscriptions] = useState([]);
  const [budgetCategories, setBudgetCategories] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [filter, setFilter] = useState('all');
  const [scanning, setScanning] = useState(false);
  const [scanBanner, setScanBanner] = useState('');
  const [paymentBanner, setPaymentBanner] = useState('');
  const [actionError, setActionError] = useState('');
  const [updatingIds, setUpdatingIds] = useState({});

  const [showAddModal, setShowAddModal] = useState(false);
  const [editingSub, setEditingSub] = useState(null);
  const [subForm, setSubForm] = useState(createEmptySubForm);
  const [renewalEdited, setRenewalEdited] = useState(false);
  const [creatingSub, setCreatingSub] = useState(false);
  const [subFormError, setSubFormError] = useState('');

  const mountedRef = useRef(true);
  const scanningRef = useRef(false);
  const creatingSubRef = useRef(false);
  const updatingRef = useRef(new Set());

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadSubscriptions = useCallback(async () => {
    setLoadingList(true);
    setLoadError('');
    try {
      const [items, overview] = await Promise.all([
        subscriptionsApi.list(),
        planningApi.getOverview().catch(() => ({ budgets: [] })),
      ]);
      if (mountedRef.current) {
        setSubscriptions(items || []);
        const bCats = (overview?.budgets || [])
          .map((b) => String(b?.category || '').trim())
          .filter(Boolean);
        setBudgetCategories(Array.from(new Set(bCats)));
      }
    } catch (err) {
      if (mountedRef.current) {
        setLoadError(err?.message || 'Unable to load subscriptions. Please try again.');
      }
    } finally {
      if (mountedRef.current) {
        setLoadingList(false);
      }
    }
  }, []);

  useEffect(() => {
    loadSubscriptions();
  }, [loadSubscriptions]);

  const summary = useMemo(
    () => calculateSubscriptionSummary(subscriptions),
    [subscriptions]
  );

  const categoryOptions = useMemo(() => {
    const merged = [...budgetCategories, ...DEFAULT_SUB_CATEGORIES];
    const seen = new Set();
    return merged.filter((cat) => {
      const key = cat.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [budgetCategories]);

  const resolveExactCategory = useCallback(
    (rawCategory) => {
      const trimmed = String(rawCategory || '').trim();
      if (!trimmed) return 'Subscriptions';
      const matchingBudgetCat = budgetCategories.find(
        (bCat) => bCat.toLowerCase() === trimmed.toLowerCase()
      );
      return matchingBudgetCat || trimmed;
    },
    [budgetCategories]
  );

  const filtered = useMemo(() => {
    if (filter === 'all') return subscriptions;
    if (filter === 'attention') {
      return subscriptions.filter(
        (s) => s.status === 'unused' || s.status === 'duplicate'
      );
    }
    return subscriptions.filter((s) => s.status === filter);
  }, [subscriptions, filter]);

  const handleRefreshScan = async () => {
    if (scanningRef.current || loadingList) return;

    scanningRef.current = true;
    setScanning(true);
    setScanBanner('');
    setActionError('');

    try {
      const res = await subscriptionsApi.refreshAnalysis();
      if (!mountedRef.current) return;
      if (res?.subscriptions) {
        setSubscriptions(res.subscriptions);
      } else {
        const refreshed = await subscriptionsApi.list();
        if (!mountedRef.current) return;
        setSubscriptions(refreshed || []);
      }
      setScanBanner('AI recurrence & duplicate scan completed.');
    } catch (err) {
      if (mountedRef.current) {
        setActionError(
          `Could not run AI subscription scan: ${err?.message || 'Please try again.'}`
        );
      }
    } finally {
      scanningRef.current = false;
      if (mountedRef.current) {
        setScanning(false);
      }
    }
  };

  const handleStatusChange = async (id, nextStatus) => {
    if (updatingRef.current.has(id)) return;

    const existingSub = subscriptions.find((s) => s.id === id) || null;
    updatingRef.current.add(id);
    setUpdatingIds((prev) => ({ ...prev, [id]: true }));
    setActionError('');

    try {
      const updated = await subscriptionsApi.updateStatus(id, nextStatus, existingSub);
      if (!mountedRef.current) return;
      if (updated) {
        setSubscriptions((prev) => prev.map((s) => (s.id === id ? updated : s)));
      }
    } catch (err) {
      if (mountedRef.current) {
        setActionError(
          `Could not update subscription: ${err?.message || 'Please try again.'}`
        );
      }
    } finally {
      updatingRef.current.delete(id);
      if (mountedRef.current) {
        setUpdatingIds((prev) => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
      }
    }
  };

  const openAddModal = () => {
    setSubFormError('');
    setEditingSub(null);
    setRenewalEdited(false);
    setSubForm(createEmptySubForm());
    setShowAddModal(true);
  };

  const openEditModal = (sub) => {
    setSubFormError('');
    setEditingSub(sub);
    setRenewalEdited(true);
    setSubForm({
      name: sub.name || '',
      category: sub.category || 'Subscriptions',
      amount: sub.amount !== undefined && sub.amount !== null ? String(sub.amount) : '',
      billingCycle: sub.billingCycle || 'monthly',
      startDate: sub.lastChargedDate || sub.createdAt?.slice?.(0, 10) || getLocalDateString(),
      nextRenewalDate: sub.nextRenewalDate || getLocalDateString(),
    });
    setShowAddModal(true);
  };

  const closeAddModal = () => {
    if (creatingSubRef.current) return;
    setSubFormError('');
    setEditingSub(null);
    setRenewalEdited(false);
    setShowAddModal(false);
  };

  const handleSaveSubscription = async (e) => {
    e.preventDefault();
    if (creatingSubRef.current) return;

    const name = subForm.name.trim();
    const resolvedCategory = resolveExactCategory(subForm.category);
    const amount = Number(subForm.amount);
    if (!name) {
      setSubFormError('Please enter a service name.');
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setSubFormError('Cost must be greater than 0.');
      return;
    }
    if (!subForm.nextRenewalDate) {
      setSubFormError('Please choose the next payment date.');
      return;
    }

    creatingSubRef.current = true;
    setCreatingSub(true);
    setSubFormError('');
    setActionError('');
    setPaymentBanner('');

    try {
      if (editingSub) {
        const updated = await subscriptionsApi.update(editingSub.id, {
          ...editingSub,
          name,
          category: resolvedCategory,
          amount,
          billingCycle: subForm.billingCycle,
          nextRenewalDate: subForm.nextRenewalDate || null,
        });
        if (!mountedRef.current) return;
        setSubscriptions((prev) => prev.map((s) => (s.id === editingSub.id ? updated : s)));
      } else {
        const created = await subscriptionsApi.create({
          name,
          category: resolvedCategory,
          amount,
          billingCycle: subForm.billingCycle,
          nextRenewalDate: subForm.nextRenewalDate || null,
          lastChargedDate: null,
          status: 'active',
        });
        if (!mountedRef.current) return;
        setSubscriptions((prev) => [created, ...prev]);
      }
      setSubForm(createEmptySubForm());
      setEditingSub(null);
      setRenewalEdited(false);
      setShowAddModal(false);
    } catch (err) {
      if (mountedRef.current) {
        setSubFormError(err?.message || 'Unable to save subscription.');
      }
    } finally {
      creatingSubRef.current = false;
      if (mountedRef.current) {
        setCreatingSub(false);
      }
    }
  };

  const handleMarkAsPaid = async (sub) => {
    if (!sub || sub.status === 'cancelled' || updatingRef.current.has(sub.id)) return;

    const paymentDate = getLocalDateString();
    const resolvedCategory = resolveExactCategory(sub.category);

    updatingRef.current.add(sub.id);
    setUpdatingIds((prev) => ({ ...prev, [sub.id]: true }));
    setActionError('');
    setPaymentBanner('');

    try {
      const { subscription: updatedSub, transaction } = await subscriptionsApi.markPaid(sub.id, {
        existingSub: sub,
        paymentDate,
        resolvedCategory,
      });
      if (!mountedRef.current) return;
      if (updatedSub) {
        setSubscriptions((prev) => prev.map((s) => (s.id === sub.id ? updatedSub : s)));
      }
      const nextDateLabel = updatedSub?.nextRenewalDate
        ? ` Next payment updated to ${formatDate(updatedSub.nextRenewalDate)}.`
        : '';
      setPaymentBanner(
        `Payment of ${formatExactCurrency(transaction?.amount ?? sub.amount, currency)} recorded for "${sub.name}" (${resolvedCategory}) on ${formatDate(paymentDate)}.${nextDateLabel}`
      );
    } catch (err) {
      if (mountedRef.current) {
        setActionError(err?.message || `Could not record payment for "${sub.name}". Please retry.`);
      }
    } finally {
      updatingRef.current.delete(sub.id);
      if (mountedRef.current) {
        setUpdatingIds((prev) => {
          const next = { ...prev };
          delete next[sub.id];
          return next;
        });
      }
    }
  };

  const handleDeleteSubscription = async (id) => {
    if (updatingRef.current.has(id)) return;

    updatingRef.current.add(id);
    setUpdatingIds((prev) => ({ ...prev, [id]: true }));
    setActionError('');

    try {
      await subscriptionsApi.remove(id);
      if (!mountedRef.current) return;
      setSubscriptions((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      if (mountedRef.current) {
        setActionError(
          `Could not delete subscription: ${err?.message || 'Please try again.'}`
        );
      }
    } finally {
      updatingRef.current.delete(id);
      if (mountedRef.current) {
        setUpdatingIds((prev) => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
      }
    }
  };

  return (
    <>
      <section className="kpi-grid-3">
        <div className="card">
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Active Monthly Spend</div>
          <div className="tabular-nums" style={{ fontSize: 26, fontWeight: 800, marginTop: 8 }}>
            {formatExactCurrency(summary.monthlySpend, currency)}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
            {summary.activeCount} recurring services tracked
          </div>
        </div>

        <div className="card">
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Flagged by AI</div>
          <div
            className="tabular-nums"
            style={{ fontSize: 26, fontWeight: 800, marginTop: 8, color: 'var(--color-danger)' }}
          >
            {summary.flaggedCount} plans
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
            {summary.unusedCount} unused ({formatExactCurrency(summary.unusedSavings, currency)}/mo) •{' '}
            {summary.duplicateCount} duplicate ({formatExactCurrency(summary.duplicateSavings, currency)}/mo)
          </div>
        </div>

        <div className="card">
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Potential Annual Savings</div>
          <div
            className="tabular-nums"
            style={{ fontSize: 26, fontWeight: 800, marginTop: 8, color: 'var(--brand-primary)' }}
          >
            {formatExactCurrency(summary.annualPotentialSavings, currency)}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
            {formatExactCurrency(summary.potentialSavings, currency)}/month if cancelled
          </div>
        </div>
      </section>

      {loadError && (
        <div
          className="alert-banner alert-danger"
          role="alert"
          style={{ alignItems: 'center', justifyContent: 'space-between' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <AlertCircle size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
            <span>Could not load subscriptions: {loadError}</span>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={loadSubscriptions}
            disabled={loadingList}
          >
            <RotateCcw size={13} aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}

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

      {scanBanner && (
        <div
          className="alert-banner alert-ai"
          style={{ alignItems: 'center', justifyContent: 'space-between' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={18} aria-hidden="true" />
            <span>{scanBanner}</span>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setScanBanner('')}
          >
            Dismiss
          </button>
        </div>
      )}

      {paymentBanner && (
        <div
          className="alert-banner alert-success"
          role="status"
          style={{ alignItems: 'center', justifyContent: 'space-between' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <CheckCircle2 size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
            <span>{paymentBanner}</span>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setPaymentBanner('')}
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="card">
        <div
          className="card-header"
          style={{ flexWrap: 'wrap', alignItems: 'center', marginBottom: 18 }}
        >
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {STATUS_FILTERS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                className={`btn btn-sm ${
                  filter === tab.key ? 'btn-primary' : 'btn-secondary'
                }`}
                onClick={() => setFilter(tab.key)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={openAddModal}
            >
              <Plus size={14} aria-hidden="true" /> Add Subscription
            </button>
            <button
              type="button"
              className="btn btn-ai btn-sm"
              onClick={handleRefreshScan}
              disabled={scanning || loadingList}
            >
              <RefreshCw size={14} aria-hidden="true" />
              <span>{scanning ? 'Analyzing...' : 'Run AI Subscription Scan'}</span>
            </button>
          </div>
        </div>

        {loadingList ? (
          <div
            role="status"
            aria-live="polite"
            style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}
          >
            Loading subscriptions...
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Service</th>
                  <th>Status &amp; AI Signal</th>
                  <th>Next Payment</th>
                  <th>Billing Amount</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((sub) => {
                  const days = daysUntil(sub.nextRenewalDate);
                  const isUpdating = Boolean(updatingIds[sub.id]);
                  const isPaidForCycle = isSubscriptionPaidForCurrentCycle(sub);
                  return (
                    <tr key={sub.id}>
                      <td>
                        <div style={{ fontWeight: 700 }}>{sub.name}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          {sub.category} • AI confidence {Math.round((sub.confidence || 0.9) * 100)}%
                        </div>
                      </td>

                      <td style={{ maxWidth: 340 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                          {sub.status === 'unused' && (
                            <span className="badge badge-danger">
                              <AlertCircle size={12} aria-hidden="true" /> Unused ({sub.lastUsedDaysAgo}d)
                            </span>
                          )}
                          {sub.status === 'duplicate' && (
                            <span className="badge badge-warning">
                              <Copy size={12} aria-hidden="true" /> Duplicate of {sub.duplicateOf}
                            </span>
                          )}
                          {sub.status === 'active' && (
                            <span className="badge badge-success">
                              <CheckCircle2 size={12} aria-hidden="true" /> Active
                            </span>
                          )}
                          {sub.status === 'cancelled' && (
                            <span className="badge badge-neutral">Cancelled</span>
                          )}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                          {formatInsightCurrency(sub.aiInsight, currency)}
                        </div>
                      </td>

                      <td>
                        <div>{formatDate(sub.nextRenewalDate)}</div>
                        {days !== null && days >= 0 && sub.status !== 'cancelled' && (
                          <div style={{ fontSize: 12, color: days <= 5 ? 'var(--color-warning)' : 'var(--text-muted)' }}>
                            {days === 0
                              ? 'Renews today'
                              : days === 1
                              ? 'In 1 day'
                              : `In ${days} days`}
                          </div>
                        )}
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                          {sub.lastChargedDate ? `Last paid ${formatDate(sub.lastChargedDate)}` : 'Not paid yet'}
                        </div>
                      </td>

                      <td className="tabular-nums" style={{ fontWeight: 700 }}>
                        {formatExactCurrency(sub.amount, currency)}
                        <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 400 }}>
                          /
                          {sub.billingCycle === 'yearly'
                            ? 'yr'
                            : sub.billingCycle === 'quarterly'
                            ? 'qtr'
                            : sub.billingCycle === 'biweekly'
                            ? '2wk'
                            : sub.billingCycle === 'weekly'
                            ? 'wk'
                            : 'mo'}
                        </span>
                      </td>

                      <td style={{ textAlign: 'right' }}>
                        {sub.status !== 'cancelled' ? (
                          <div style={{ display: 'inline-flex', gap: 4, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                            <button
                              type="button"
                              className={`btn btn-sm ${isPaidForCycle ? 'btn-secondary' : 'btn-primary'}`}
                              onClick={() => handleMarkAsPaid(sub)}
                              disabled={isUpdating || isPaidForCycle}
                              aria-label={
                                isPaidForCycle
                                  ? `${sub.name} already paid for current cycle`
                                  : `Mark ${sub.name} as paid`
                              }
                            >
                              <CreditCard size={13} aria-hidden="true" />
                              <span>{isPaidForCycle ? 'Paid' : 'Mark as Paid'}</span>
                            </button>
                            {sub.status !== 'active' && (
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => handleStatusChange(sub.id, 'active')}
                                disabled={isUpdating}
                              >
                                Keep
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => openEditModal(sub)}
                              disabled={isUpdating}
                              aria-label={`Edit ${sub.name}`}
                            >
                              <Pencil size={13} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger-soft btn-sm"
                              onClick={() => handleStatusChange(sub.id, 'cancelled')}
                              disabled={isUpdating}
                              aria-label={`Cancel ${sub.name}`}
                            >
                              <Trash2 size={13} aria-hidden="true" /> Cancel
                            </button>
                          </div>
                        ) : (
                          <div style={{ display: 'inline-flex', gap: 4 }}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => handleStatusChange(sub.id, 'active')}
                              disabled={isUpdating}
                              aria-label={`Restore ${sub.name}`}
                            >
                              Restore
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => openEditModal(sub)}
                              disabled={isUpdating}
                              aria-label={`Edit ${sub.name}`}
                            >
                              <Pencil size={13} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => handleDeleteSubscription(sub.id)}
                              disabled={isUpdating}
                              aria-label={`Delete ${sub.name}`}
                            >
                              <Trash2 size={13} aria-hidden="true" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}

                {filtered.length === 0 && !loadError && (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 28 }}>
                      No subscriptions match this filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showAddModal && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={editingSub ? 'Edit Subscription' : 'Add Subscription'}
        >
          <div className="modal-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 className="card-title">
                {editingSub ? 'Edit Subscription' : 'Add Subscription'}
              </h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={closeAddModal}
                disabled={creatingSub}
              >
                Close
              </button>
            </div>

            {subFormError && (
              <div className="alert-banner alert-danger" role="alert" style={{ padding: 10 }}>
                <AlertCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
                <span style={{ fontSize: 13 }}>{subFormError}</span>
              </div>
            )}

            <form
              onSubmit={handleSaveSubscription}
              noValidate
              style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
            >
              <div className="form-group">
                <label className="form-label" htmlFor="sub-name">
                  Service Name
                </label>
                <input
                  id="sub-name"
                  className="input"
                  placeholder="e.g. Notion Plus"
                  value={subForm.name}
                  onChange={(e) => setSubForm({ ...subForm, name: e.target.value })}
                  disabled={creatingSub}
                  required
                />
              </div>

              <div className="grid-2" style={{ gap: 12 }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="sub-category">
                    Category
                  </label>
                  <input
                    id="sub-category"
                    list="sub-category-list"
                    className="input"
                    placeholder="Subscriptions"
                    value={subForm.category}
                    onChange={(e) => setSubForm({ ...subForm, category: e.target.value })}
                    disabled={creatingSub}
                  />
                  <datalist id="sub-category-list">
                    {categoryOptions.map((cat) => (
                      <option key={cat} value={cat} />
                    ))}
                  </datalist>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="sub-amount">
                    Billing Amount ({currencySymbol})
                  </label>
                  <input
                    id="sub-amount"
                    type="number"
                    min="0.01"
                    step="0.01"
                    className="input"
                    placeholder="9.99"
                    value={subForm.amount}
                    onChange={(e) => setSubForm({ ...subForm, amount: e.target.value })}
                    disabled={creatingSub}
                    required
                  />
                </div>
              </div>

              <div className="grid-3" style={{ gap: 12 }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="sub-cycle">
                    Billing Cycle
                  </label>
                  <select
                    id="sub-cycle"
                    className="select"
                    value={subForm.billingCycle}
                    onChange={(e) => {
                      const nextCycle = e.target.value;
                      setSubForm((prev) => ({
                        ...prev,
                        billingCycle: nextCycle,
                        ...(!editingSub && !renewalEdited
                          ? { nextRenewalDate: advanceDateByCycle(prev.startDate, nextCycle) }
                          : {}),
                      }));
                    }}
                    disabled={creatingSub}
                  >
                    {BILLING_CYCLES.map((cycle) => (
                      <option key={cycle.value} value={cycle.value}>
                        {cycle.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="sub-start-date">
                    Start Date
                  </label>
                  <input
                    id="sub-start-date"
                    type="date"
                    className="input"
                    value={subForm.startDate}
                    onChange={(e) => {
                      const nextStart = e.target.value;
                      setSubForm((prev) => ({
                        ...prev,
                        startDate: nextStart,
                        ...(!editingSub && !renewalEdited && nextStart
                          ? { nextRenewalDate: advanceDateByCycle(nextStart, prev.billingCycle) }
                          : {}),
                      }));
                    }}
                    disabled={creatingSub || Boolean(editingSub)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="sub-renewal">
                    Next Payment Date
                  </label>
                  <input
                    id="sub-renewal"
                    type="date"
                    className="input"
                    value={subForm.nextRenewalDate}
                    onChange={(e) => {
                      setRenewalEdited(true);
                      setSubForm({ ...subForm, nextRenewalDate: e.target.value });
                    }}
                    disabled={creatingSub}
                    required
                  />
                </div>
              </div>

              {!editingSub && (
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Creating a subscription tracks its recurring cost only; actual expenses and budgets update when you click <strong>Mark as Paid</strong>.
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={closeAddModal}
                  disabled={creatingSub}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={creatingSub}>
                  {creatingSub ? 'Saving...' : 'Save Subscription'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

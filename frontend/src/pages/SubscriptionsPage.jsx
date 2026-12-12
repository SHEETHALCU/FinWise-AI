import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { subscriptionsApi } from '../services/apiClient';
import { calculateSubscriptionSummary } from '../utils/finance';
import { daysUntil, formatDate, formatExactCurrency } from '../utils/formatters';

const STATUS_FILTERS = [
  { key: 'all', label: 'All Plans' },
  { key: 'attention', label: 'Needs Attention' },
  { key: 'active', label: 'Active' },
  { key: 'cancelled', label: 'Cancelled' },
];

export default function SubscriptionsPage() {
  const [subscriptions, setSubscriptions] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [filter, setFilter] = useState('all');
  const [scanning, setScanning] = useState(false);
  const [scanBanner, setScanBanner] = useState('');
  const [actionError, setActionError] = useState('');
  const [updatingIds, setUpdatingIds] = useState({});

  const mountedRef = useRef(true);
  const scanningRef = useRef(false);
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
      const items = await subscriptionsApi.list();
      if (mountedRef.current) {
        setSubscriptions(items || []);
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

    updatingRef.current.add(id);
    setUpdatingIds((prev) => ({ ...prev, [id]: true }));
    setActionError('');

    try {
      const updated = await subscriptionsApi.updateStatus(id, nextStatus);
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

  return (
    <>
      <section className="kpi-grid-3">
        <div className="card">
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Active Monthly Spend</div>
          <div className="tabular-nums" style={{ fontSize: 26, fontWeight: 800, marginTop: 8 }}>
            {formatExactCurrency(summary.monthlySpend)}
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
            {summary.unusedCount} unused ({formatExactCurrency(summary.unusedSavings)}/mo) •{' '}
            {summary.duplicateCount} duplicate ({formatExactCurrency(summary.duplicateSavings)}/mo)
          </div>
        </div>

        <div className="card">
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Potential Annual Savings</div>
          <div
            className="tabular-nums"
            style={{ fontSize: 26, fontWeight: 800, marginTop: 8, color: 'var(--brand-primary)' }}
          >
            {formatExactCurrency(summary.annualPotentialSavings)}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
            {formatExactCurrency(summary.potentialSavings)}/month if cancelled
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
        <div className="alert-banner alert-ai">
          <Sparkles size={18} aria-hidden="true" />
          <span>{scanBanner}</span>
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
                  <th>Next Renewal</th>
                  <th>Monthly Cost</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((sub) => {
                  const days = daysUntil(sub.nextRenewalDate);
                  const isUpdating = Boolean(updatingIds[sub.id]);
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
                          {sub.aiInsight}
                        </div>
                      </td>

                      <td>
                        <div>{formatDate(sub.nextRenewalDate)}</div>
                        {days !== null && days >= 0 && sub.status !== 'cancelled' && (
                          <div style={{ fontSize: 12, color: days <= 5 ? 'var(--color-warning)' : 'var(--text-muted)' }}>
                            In {days} days
                          </div>
                        )}
                      </td>

                      <td className="tabular-nums" style={{ fontWeight: 700 }}>
                        {formatExactCurrency(sub.amount)}
                        <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 400 }}>
                          /mo
                        </span>
                      </td>

                      <td style={{ textAlign: 'right' }}>
                        {sub.status !== 'cancelled' ? (
                          <div style={{ display: 'inline-flex', gap: 6 }}>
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
                              className="btn btn-danger-soft btn-sm"
                              onClick={() => handleStatusChange(sub.id, 'cancelled')}
                              disabled={isUpdating}
                              aria-label={`Cancel ${sub.name}`}
                            >
                              <Trash2 size={13} aria-hidden="true" /> Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleStatusChange(sub.id, 'active')}
                            disabled={isUpdating}
                            aria-label={`Restore ${sub.name}`}
                          >
                            Restore
                          </button>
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
    </>
  );
}

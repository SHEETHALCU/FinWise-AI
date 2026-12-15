import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Pencil, Plus, RotateCcw, Search, Trash2, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { planningApi, transactionsApi } from '../services/apiClient';
import { calculateTransactionSummary, getLocalDateString } from '../utils/finance';
import { formatDate, formatExactCurrency, getCurrencySymbol } from '../utils/formatters';

const CATEGORIES = [
  'Groceries',
  'Dining',
  'Subscriptions',
  'Housing',
  'Transport',
  'Utilities',
  'Salary',
  'Freelance',
];

function createEmptyForm() {
  return {
    date: getLocalDateString(),
    merchant: '',
    category: 'Groceries',
    type: 'expense',
    amount: '',
    notes: '',
  };
}

export function parseCsvTransactions(text) {
  const input = String(text || '');
  const records = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  let unclosedQuote = false;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    const next = input[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      if (field.trim() === '') {
        field = '';
        inQuotes = true;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === ',') {
      row.push(field.trim());
      field = '';
      continue;
    }

    if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && next === '\n') {
        i += 1;
      }
      row.push(field.trim());
      if (row.some((cell) => cell !== '')) {
        records.push(row);
      }
      row = [];
      field = '';
      continue;
    }

    field += ch;
  }

  if (inQuotes) {
    unclosedQuote = true;
  }
  row.push(field.trim());
  if (row.some((cell) => cell !== '')) {
    records.push(row);
  }

  if (unclosedQuote && records.length <= 1) {
    return { rows: [], skippedCount: 0, error: 'CSV contains an unclosed quotation mark.' };
  }

  if (records.length < 2) {
    return {
      rows: [],
      skippedCount: 0,
      error: 'CSV file must include a header row and at least one transaction row.',
    };
  }

  const headerCells = records[0].map((h) => h.toLowerCase());
  const knownHeaders = ['date', 'merchant', 'category', 'type', 'amount', 'notes'];
  const hasNamedHeader = knownHeaders.some((col) => headerCells.includes(col));

  const colIdx = hasNamedHeader
    ? {
        date: headerCells.indexOf('date'),
        merchant: headerCells.indexOf('merchant'),
        category: headerCells.indexOf('category'),
        type: headerCells.indexOf('type'),
        amount: headerCells.indexOf('amount'),
        notes: headerCells.indexOf('notes'),
      }
    : { date: 0, merchant: 1, category: 2, type: 3, amount: 4, notes: 5 };

  const rows = [];
  let skippedCount = 0;

  records.slice(1).forEach((cells, idx) => {
    // If final row had an unclosed quote, skip it safely
    if (unclosedQuote && idx === records.length - 2) {
      skippedCount += 1;
      return;
    }
    if (cells.length < 5) {
      skippedCount += 1;
      return;
    }

    const readCell = (index) => (index >= 0 && index < cells.length ? cells[index] : '');
    const date = readCell(colIdx.date);
    const merchant = readCell(colIdx.merchant);
    const category = readCell(colIdx.category);
    const rawType = readCell(colIdx.type).toLowerCase();
    const rawAmount = readCell(colIdx.amount).replace(/[$₹€£,\s]/g, '');
    const parsedAmount = Number(rawAmount);
    const notes = readCell(colIdx.notes);

    if (!merchant || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      skippedCount += 1;
      return;
    }

    rows.push({
      date: date || getLocalDateString(),
      merchant,
      category: category || 'Uncategorized',
      type: rawType === 'income' ? 'income' : 'expense',
      amount: parsedAmount,
      notes,
    });
  });

  if (rows.length === 0) {
    return {
      rows: [],
      skippedCount,
      error: 'No valid transaction rows found in the CSV file.',
    };
  }

  return { rows, skippedCount, error: '' };
}

export default function TransactionsPage() {
  const { currency } = useAuth();
  const currencySymbol = getCurrencySymbol(currency);
  const [transactions, setTransactions] = useState([]);
  const [budgetCategories, setBudgetCategories] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [showModal, setShowModal] = useState(false);
  const [editingTx, setEditingTx] = useState(null);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [deletingIds, setDeletingIds] = useState({});
  const [importing, setImporting] = useState(false);
  const [actionError, setActionError] = useState('');
  const [importNotice, setImportNotice] = useState('');

  const fileInputRef = useRef(null);
  const mountedRef = useRef(true);
  const submittingRef = useRef(false);
  const deletingRef = useRef(new Set());
  const importingRef = useRef(false);

  const [form, setForm] = useState(createEmptyForm);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadTransactions = useCallback(async () => {
    setLoadingList(true);
    setLoadError('');
    try {
      const [items, overview] = await Promise.all([
        transactionsApi.list(),
        planningApi.getOverview().catch(() => ({ budgets: [] })),
      ]);
      if (mountedRef.current) {
        setTransactions(items || []);
        const bCats = (overview?.budgets || [])
          .map((b) => String(b?.category || '').trim())
          .filter(Boolean);
        setBudgetCategories(Array.from(new Set(bCats)));
      }
    } catch (err) {
      if (mountedRef.current) {
        setLoadError(err?.message || 'Unable to load transactions. Please try again.');
      }
    } finally {
      if (mountedRef.current) {
        setLoadingList(false);
      }
    }
  }, []);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  const filtered = useMemo(() => {
    return transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        (tx.merchant || '').toLowerCase().includes(q) ||
        (tx.category || '').toLowerCase().includes(q) ||
        (tx.notes || '').toLowerCase().includes(q)
      );
    });
  }, [transactions, search, typeFilter]);

  const totals = useMemo(() => calculateTransactionSummary(filtered), [filtered]);

  const categoryOptions = useMemo(() => {
    const merged = [...budgetCategories, ...CATEGORIES];
    const seen = new Set();
    return merged.filter((cat) => {
      const key = cat.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [budgetCategories]);

  const openAddModal = () => {
    setFormError('');
    setEditingTx(null);
    setForm(createEmptyForm());
    setShowModal(true);
  };

  const openEditModal = (tx) => {
    setFormError('');
    setEditingTx(tx);
    setForm({
      date: tx.date || getLocalDateString(),
      merchant: tx.merchant || '',
      category: tx.category || 'Groceries',
      type: tx.type === 'income' ? 'income' : 'expense',
      amount: tx.amount !== undefined && tx.amount !== null ? String(tx.amount) : '',
      notes: tx.notes || '',
    });
    setShowModal(true);
  };

  const closeAddModal = () => {
    if (submittingRef.current) return;
    setFormError('');
    setEditingTx(null);
    setShowModal(false);
  };

  const resolveExactCategory = (rawCategory) => {
    const trimmed = String(rawCategory || '').trim();
    if (!trimmed) return '';
    const matchingBudgetCat = budgetCategories.find(
      (bCat) => bCat.toLowerCase() === trimmed.toLowerCase()
    );
    return matchingBudgetCat || trimmed;
  };

  const handleSaveTransaction = async (e) => {
    e.preventDefault();
    if (submittingRef.current) return;

    const trimmedMerchant = form.merchant.trim();
    const resolvedCategory = resolveExactCategory(form.category);
    const numericAmount = Number(form.amount);
    if (!trimmedMerchant) {
      setFormError('Please enter a merchant or income source.');
      return;
    }
    if (!resolvedCategory) {
      setFormError('Please enter a category.');
      return;
    }
    if (!form.date) {
      setFormError('Please select a transaction date.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setFormError('Please enter an amount greater than 0.');
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setFormError('');
    setActionError('');

    try {
      const payload = {
        ...form,
        merchant: trimmedMerchant,
        category: resolvedCategory,
      };
      if (editingTx) {
        const updated = await transactionsApi.update(editingTx.id, payload);
        if (!mountedRef.current) return;
        setTransactions((prev) => prev.map((tx) => (tx.id === editingTx.id ? updated : tx)));
      } else {
        const created = await transactionsApi.create(payload);
        if (!mountedRef.current) return;
        setTransactions((prev) => [created, ...prev]);
      }
      setEditingTx(null);
      setShowModal(false);
      setForm(createEmptyForm());
    } catch (err) {
      if (mountedRef.current) {
        setFormError(err?.message || 'Unable to save transaction. Please try again.');
      }
    } finally {
      submittingRef.current = false;
      if (mountedRef.current) {
        setSubmitting(false);
      }
    }
  };

  const handleDelete = async (id) => {
    if (deletingRef.current.has(id)) return;

    deletingRef.current.add(id);
    setDeletingIds((prev) => ({ ...prev, [id]: true }));
    setActionError('');

    try {
      await transactionsApi.remove(id);
      if (!mountedRef.current) return;
      setTransactions((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      if (mountedRef.current) {
        setActionError(err?.message || 'Unable to delete transaction. Please try again.');
      }
    } finally {
      deletingRef.current.delete(id);
      if (mountedRef.current) {
        setDeletingIds((prev) => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
      }
    }
  };

  const handleCsvUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || importingRef.current) return;

    importingRef.current = true;
    setImporting(true);
    setActionError('');
    setImportNotice('');

    try {
      const text = await file.text();
      const { rows, skippedCount, error } = parseCsvTransactions(text);

      if (error) {
        setActionError(error);
        return;
      }

      const resolvedRows = rows.map((row) => ({
        ...row,
        category: resolveExactCategory(row.category) || 'Uncategorized',
      }));
      const result = await transactionsApi.importCsv(resolvedRows);
      if (!mountedRef.current) return;
      if (result?.items) {
        setTransactions((prev) => [...result.items, ...prev]);
        const skippedSuffix =
          skippedCount > 0
            ? ` (${skippedCount} malformed ${skippedCount === 1 ? 'row' : 'rows'} skipped)`
            : '';
        setImportNotice(
          `Imported ${result.items.length} transactions from ${file.name}${skippedSuffix}.`
        );
      }
    } catch (err) {
      if (mountedRef.current) {
        setActionError(err?.message || 'Unable to import CSV file. Please try again.');
      }
    } finally {
      importingRef.current = false;
      if (mountedRef.current) {
        setImporting(false);
      }
      e.target.value = '';
    }
  };

  return (
    <>
      <section className="kpi-grid-3">
        <div className="card">
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Filtered Income</div>
          <div
            className="tabular-nums"
            style={{ fontSize: 24, fontWeight: 800, color: 'var(--color-success)', marginTop: 6 }}
          >
            +{formatExactCurrency(totals.income, currency)}
          </div>
        </div>
        <div className="card">
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Filtered Expenses</div>
          <div className="tabular-nums" style={{ fontSize: 24, fontWeight: 800, marginTop: 6 }}>
            {totals.expenses > 0 ? '-' : ''}
            {formatExactCurrency(totals.expenses, currency)}
          </div>
        </div>
        <div className="card">
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Net Cashflow</div>
          <div className="tabular-nums" style={{ fontSize: 24, fontWeight: 800, marginTop: 6 }}>
            {formatExactCurrency(totals.net, currency)}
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
            <span>Could not load transactions: {loadError}</span>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={loadTransactions}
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

      {importNotice && (
        <div
          className="alert-banner alert-ai"
          style={{ alignItems: 'center', justifyContent: 'space-between' }}
        >
          <span>{importNotice}</span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setImportNotice('')}
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="card">
        <div className="filter-toolbar">
          <div className="filter-controls">
            <div className="filter-search">
              <Search
                size={15}
                style={{
                  position: 'absolute',
                  left: 11,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                }}
              />
              <input
                className="input"
                style={{ paddingLeft: 34 }}
                placeholder="Search merchant or category..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              className="select filter-type-select"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              aria-label="Filter by transaction type"
            >
              <option value="all">All Types</option>
              <option value="income">Income Only</option>
              <option value="expense">Expenses Only</option>
            </select>
          </div>

          <div className="filter-actions">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              style={{ display: 'none' }}
              onChange={handleCsvUpload}
            />
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={importing}
            >
              <Upload size={14} aria-hidden="true" />
              <span>{importing ? 'Importing...' : 'Import CSV'}</span>
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={openAddModal}
            >
              <Plus size={14} aria-hidden="true" /> Add Transaction
            </button>
          </div>
        </div>

        {loadingList ? (
          <div
            role="status"
            aria-live="polite"
            style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}
          >
            Loading transactions...
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Merchant</th>
                  <th>Category</th>
                  <th>Type</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((tx) => {
                  const isDeleting = Boolean(deletingIds[tx.id]);
                  return (
                    <tr key={tx.id}>
                      <td style={{ whiteSpace: 'nowrap' }}>{formatDate(tx.date)}</td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{tx.merchant}</div>
                        {tx.notes && (
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{tx.notes}</div>
                        )}
                      </td>
                      <td>
                        <span className="badge badge-neutral">{tx.category}</span>
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            tx.type === 'income' ? 'badge-success' : 'badge-info'
                          }`}
                        >
                          {tx.type}
                        </span>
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
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', gap: 4 }}>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            aria-label={`Edit ${tx.merchant}`}
                            onClick={() => openEditModal(tx)}
                            disabled={isDeleting}
                          >
                            <Pencil size={14} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            aria-label={`Delete ${tx.merchant}`}
                            onClick={() => handleDelete(tx.id)}
                            disabled={isDeleting}
                          >
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && !loadError && (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)' }}>
                      No matching transactions found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={editingTx ? 'Edit Transaction' : 'Add Transaction'}
        >
          <div className="modal-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 className="card-title">{editingTx ? 'Edit Transaction' : 'Add Transaction'}</h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={closeAddModal}
                disabled={submitting}
              >
                Close
              </button>
            </div>

            {formError && (
              <div className="alert-banner alert-danger" role="alert" style={{ padding: 10 }}>
                <AlertCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
                <span style={{ fontSize: 13 }}>{formError}</span>
              </div>
            )}

            <form
              onSubmit={handleSaveTransaction}
              noValidate
              style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
            >
              <div className="grid-2" style={{ gap: 12 }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="tx-type">
                    Type
                  </label>
                  <select
                    id="tx-type"
                    className="select"
                    value={form.type}
                    onChange={(e) => {
                      const nextType = e.target.value;
                      let nextCategory = form.category;
                      if (nextType === 'income' && form.category === 'Groceries') {
                        nextCategory = 'Salary';
                      } else if (nextType === 'expense' && (form.category === 'Salary' || form.category === 'Freelance')) {
                        nextCategory = 'Groceries';
                      }
                      setForm({ ...form, type: nextType, category: nextCategory });
                    }}
                    disabled={submitting}
                  >
                    <option value="expense">Expense</option>
                    <option value="income">Income</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="tx-date">
                    Date
                  </label>
                  <input
                    id="tx-date"
                    type="date"
                    className="input"
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    disabled={submitting}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="tx-merchant">
                  Merchant / Source
                </label>
                <input
                  id="tx-merchant"
                  className="input"
                  placeholder="e.g. Trader Joe's or Freelance Client"
                  value={form.merchant}
                  onChange={(e) => setForm({ ...form, merchant: e.target.value })}
                  disabled={submitting}
                  required
                />
              </div>

              <div className="grid-2" style={{ gap: 12 }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="tx-category">
                    Category
                  </label>
                  <input
                    id="tx-category"
                    list="tx-category-list"
                    className="input"
                    placeholder="e.g. Groceries"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    disabled={submitting}
                    required
                  />
                  <datalist id="tx-category-list">
                    {categoryOptions.map((cat) => (
                      <option key={cat} value={cat} />
                    ))}
                  </datalist>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="tx-amount">
                    Amount ({currencySymbol})
                  </label>
                  <input
                    id="tx-amount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    className="input"
                    placeholder="0.00"
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    disabled={submitting}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="tx-notes">
                  Notes (optional)
                </label>
                <input
                  id="tx-notes"
                  className="input"
                  placeholder="Short description"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  disabled={submitting}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={closeAddModal}
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Saving...' : 'Save Entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

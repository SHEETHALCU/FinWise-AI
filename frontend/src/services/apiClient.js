import {
  advanceDateByCycle,
  buildMonthlyCashflow,
  calculateSubscriptionSummary,
  calculateTransactionSummary,
  getLocalDateString,
  getSubscriptionCycleKey,
  isSubscriptionPaidForCurrentCycle,
  roundCurrency,
} from '../utils/finance';
import { formatCurrency, formatExactCurrency } from '../utils/formatters';
import {
  buildInitialAssistantGreeting,
  DEFAULT_USER_SETTINGS,
  HISTORICAL_CASHFLOW,
  INITIAL_ASSISTANT_MESSAGES,
  INITIAL_BUDGETS,
  INITIAL_DEBTS,
  INITIAL_GOALS,
  INITIAL_SUBSCRIPTIONS,
  INITIAL_TRANSACTIONS,
  MOCK_USER,
} from './mockData';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api/v1';

// Live backend mode by default; set VITE_USE_MOCKS=true only for isolated unit tests
export const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === 'true';

const MOCK_STORE_KEY = 'finwise_mock_store';

function createInitialMockStore() {
  return {
    transactions: [...INITIAL_TRANSACTIONS],
    subscriptions: [...INITIAL_SUBSCRIPTIONS],
    budgets: [...INITIAL_BUDGETS],
    debts: [...INITIAL_DEBTS],
    goals: [...INITIAL_GOALS],
    messages: [...INITIAL_ASSISTANT_MESSAGES],
    userProfile: { ...MOCK_USER },
    userSettings: { ...DEFAULT_USER_SETTINGS },
    mockPassword: 'demo1234',
    mockPasswordChanged: false,
  };
}

function getMockStore() {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(MOCK_STORE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.subscriptions) && Array.isArray(parsed.transactions)) {
          return {
            ...createInitialMockStore(),
            ...parsed,
            userProfile: { ...MOCK_USER, ...(parsed.userProfile || {}) },
            userSettings: { ...DEFAULT_USER_SETTINGS, ...(parsed.userSettings || {}) },
          };
        }
      }
    } catch {
      // Fall back to defaults if localStorage is corrupt
    }
  }
  return createInitialMockStore();
}

function saveMockStore(store) {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(MOCK_STORE_KEY, JSON.stringify(store));
    } catch {
      // Ignore storage quota errors
    }
  }
}

function syncSubscriptionBudget(store) {
  const summary = calculateSubscriptionSummary(store.subscriptions);
  store.budgets = store.budgets.map((b) =>
    b.category === 'Subscriptions' ? { ...b, spent: summary.monthlySpend } : b
  );
}

function getAuthHeader() {
  const token = localStorage.getItem('finwise_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function getStoredUser() {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem('finwise_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }
  return null;
}

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeader(),
      ...options.headers,
    },
    ...options,
  });

  if (!response.ok) {
    const errorPayload = await response.json().catch(() => ({}));
    const isAuthRequest =
      path.startsWith('/auth/login') || path.startsWith('/auth/register');

    if (response.status === 401 && !isAuthRequest) {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem('finwise_token');
        window.localStorage.removeItem('finwise_user');
        window.dispatchEvent(new CustomEvent('finwise:unauthorized'));
      }
      const authErr = new Error(
        errorPayload.message || 'Session expired. Please sign in again.'
      );
      authErr.status = 401;
      throw authErr;
    }

    const validationDetails =
      errorPayload.validationErrors && typeof errorPayload.validationErrors === 'object'
        ? Object.values(errorPayload.validationErrors).join(', ')
        : '';
    const baseMessage = errorPayload.message || `Request failed (${response.status})`;
    const message = validationDetails ? `${baseMessage}: ${validationDetails}` : baseMessage;
    const err = new Error(message);
    err.status = response.status;
    throw err;
  }

  if (response.status === 204) return null;
  return response.json();
}

const delay = (ms = 220) => new Promise((resolve) => setTimeout(resolve, ms));

export const healthApi = {
  async check() {
    if (USE_MOCKS) {
      return { status: 'ok', db: 'mock', mode: 'mock' };
    }
    const data = await request('/health');
    return { ...data, mode: 'live' };
  },
};

export const authApi = {
  async login({ email, password }) {
    if (USE_MOCKS) {
      await delay();
      if (!email || !password) {
        throw new Error('Email and password are required.');
      }
      const store = getMockStore();
      if (
        store.mockPasswordChanged &&
        store.userProfile?.email?.toLowerCase() === email.toLowerCase() &&
        password !== store.mockPassword
      ) {
        throw new Error('Invalid email or password.');
      }
      const matchedUser =
        store.userProfile?.email?.toLowerCase() === email.toLowerCase()
          ? store.userProfile
          : { ...MOCK_USER, email };
      if (store.userProfile?.email?.toLowerCase() !== email.toLowerCase()) {
        store.userProfile = matchedUser;
        saveMockStore(store);
      }
      return {
        token: 'mock-jwt-finwise-token',
        user: { ...matchedUser, settings: { ...store.userSettings } },
      };
    }
    return request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  async register({ name, email, password }) {
    if (USE_MOCKS) {
      await delay();
      if (!name || !email || !password) {
        throw new Error('All registration fields are required.');
      }
      const store = getMockStore();
      const nextProfile = { ...MOCK_USER, name, email };
      store.userProfile = nextProfile;
      store.mockPassword = password;
      store.mockPasswordChanged = true;
      saveMockStore(store);
      return {
        token: 'mock-jwt-finwise-token',
        user: { ...nextProfile, settings: { ...store.userSettings } },
      };
    }
    return request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
  },

  async getCurrentUser() {
    if (USE_MOCKS) {
      await delay(80);
      const store = getMockStore();
      return { ...store.userProfile, settings: { ...store.userSettings } };
    }
    return request('/auth/me');
  },
};

export const settingsApi = {
  async getSettings() {
    if (USE_MOCKS) {
      await delay(100);
      const store = getMockStore();
      return {
        profile: { ...store.userProfile, settings: { ...store.userSettings } },
        settings: { ...store.userSettings },
      };
    }
    const profile = await request('/users/me');
    return {
      profile,
      settings: { ...DEFAULT_USER_SETTINGS, ...(profile?.settings || {}) },
    };
  },

  async updateProfile(payload) {
    if (USE_MOCKS) {
      await delay(160);
      const store = getMockStore();
      const updated = {
        ...store.userProfile,
        name: String(payload.name || '').trim(),
        email: String(payload.email || '').trim(),
        monthlyIncomeTarget: Number(payload.monthlyIncomeTarget) || 0,
      };
      store.userProfile = updated;
      saveMockStore(store);
      return { ...updated, settings: { ...store.userSettings } };
    }
    return request('/users/me', {
      method: 'PUT',
      body: JSON.stringify({
        name: String(payload.name || '').trim(),
        monthlyIncomeTarget: Number(payload.monthlyIncomeTarget) || 0,
      }),
    });
  },

  async updatePreferences(payload) {
    if (USE_MOCKS) {
      await delay(140);
      const store = getMockStore();
      const updated = {
        ...store.userSettings,
        currency: payload.currency || store.userSettings.currency,
        renewalAlerts: Boolean(payload.renewalAlerts),
        renewalAlertDays: Number(payload.renewalAlertDays) || 3,
        budgetAlerts: Boolean(payload.budgetAlerts),
        aiWeeklyDigest: Boolean(payload.aiWeeklyDigest),
      };
      store.userSettings = updated;
      saveMockStore(store);
      return { ...updated };
    }
    return request('/users/me/preferences', {
      method: 'PATCH',
      body: JSON.stringify({
        currency: payload.currency || DEFAULT_USER_SETTINGS.currency,
        renewalAlerts: Boolean(payload.renewalAlerts),
        renewalAlertDays: Number(payload.renewalAlertDays) || 3,
        budgetAlerts: Boolean(payload.budgetAlerts),
        aiWeeklyDigest: Boolean(payload.aiWeeklyDigest),
      }),
    });
  },

  async changePassword({ currentPassword, newPassword }) {
    if (USE_MOCKS) {
      await delay(180);
      const store = getMockStore();
      if (currentPassword !== (store.mockPassword || 'demo1234')) {
        throw new Error('Current password is incorrect.');
      }
      if (!newPassword || newPassword.length < 8) {
        throw new Error('New password must be at least 8 characters.');
      }
      store.mockPassword = newPassword;
      store.mockPasswordChanged = true;
      saveMockStore(store);
      return { updated: true };
    }
    throw new Error('Password updates are not supported by the backend API.');
  },
};

export const transactionsApi = {
  async list() {
    if (USE_MOCKS) {
      await delay(150);
      return [...getMockStore().transactions];
    }
    return request('/transactions');
  },

  async create(payload) {
    if (USE_MOCKS) {
      await delay(180);
      const store = getMockStore();
      const created = {
        id: `tx_${Date.now()}`,
        ...payload,
        amount: Number(payload.amount),
      };
      store.transactions = [created, ...store.transactions];
      saveMockStore(store);
      return created;
    }
    return request('/transactions', {
      method: 'POST',
      body: JSON.stringify({
        merchant: String(payload.merchant || '').trim(),
        amount: Number(payload.amount),
        type: payload.type === 'income' ? 'income' : 'expense',
        category: String(payload.category || '').trim() || 'Uncategorized',
        date: payload.date || new Date().toISOString().slice(0, 10),
        notes: payload.notes || '',
      }),
    });
  },

  async update(id, payload) {
    if (USE_MOCKS) {
      await delay(150);
      const store = getMockStore();
      const updated = {
        id,
        merchant: String(payload.merchant || '').trim(),
        amount: Number(payload.amount),
        type: payload.type === 'income' ? 'income' : 'expense',
        category: String(payload.category || '').trim() || 'Uncategorized',
        date: payload.date || new Date().toISOString().slice(0, 10),
        notes: payload.notes || '',
      };
      store.transactions = store.transactions.map((tx) => (tx.id === id ? updated : tx));
      saveMockStore(store);
      return updated;
    }
    return request(`/transactions/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        merchant: String(payload.merchant || '').trim(),
        amount: Number(payload.amount),
        type: payload.type === 'income' ? 'income' : 'expense',
        category: String(payload.category || '').trim() || 'Uncategorized',
        date: payload.date || new Date().toISOString().slice(0, 10),
        notes: payload.notes || '',
      }),
    });
  },

  async remove(id) {
    if (USE_MOCKS) {
      await delay(120);
      const store = getMockStore();
      store.transactions = store.transactions.filter((tx) => tx.id !== id);
      saveMockStore(store);
      return { deleted: id };
    }
    return request(`/transactions/${id}`, { method: 'DELETE' });
  },

  async importCsv(rows) {
    if (USE_MOCKS) {
      await delay(250);
      const store = getMockStore();
      const imported = rows.map((row, idx) => ({
        id: `tx_imp_${Date.now()}_${idx}`,
        date: row.date || new Date().toISOString().slice(0, 10),
        merchant: row.merchant || 'Imported Merchant',
        category: row.category || 'Uncategorized',
        type: row.type === 'income' ? 'income' : 'expense',
        amount: Math.abs(Number(row.amount) || 0),
        notes: row.notes || 'Imported via CSV',
      }));
      store.transactions = [...imported, ...store.transactions];
      saveMockStore(store);
      return { count: imported.length, items: imported };
    }
    const items = await Promise.all(rows.map((row) => transactionsApi.create(row)));
    return { count: items.length, items };
  },
};

export const subscriptionsApi = {
  async list(status) {
    if (USE_MOCKS) {
      await delay(150);
      const items = [...getMockStore().subscriptions];
      return status ? items.filter((s) => s.status === status) : items;
    }
    const query = status ? `?status=${encodeURIComponent(status)}` : '';
    return request(`/subscriptions${query}`);
  },

  async create(payload) {
    if (USE_MOCKS) {
      await delay(150);
      const store = getMockStore();
      const created = {
        id: `sub_${Date.now()}`,
        name: String(payload.name || '').trim(),
        category: String(payload.category || '').trim() || 'Other',
        amount: roundCurrency(Number(payload.amount) || 0),
        billingCycle: payload.billingCycle || 'monthly',
        nextRenewalDate: payload.nextRenewalDate || null,
        lastChargedDate: payload.lastChargedDate || null,
        status: payload.status || 'active',
        duplicateOf: payload.duplicateOf || null,
        duplicateOfId: payload.duplicateOfId || null,
        confidence: payload.confidence ?? 1.0,
        lastUsedDaysAgo: payload.lastUsedDaysAgo ?? 0,
        aiInsight: payload.aiInsight || 'Added manually.',
      };
      store.subscriptions = [created, ...store.subscriptions];
      syncSubscriptionBudget(store);
      saveMockStore(store);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('finwise:subscriptions-updated'));
      }
      return created;
    }
    const created = await request('/subscriptions', {
      method: 'POST',
      body: JSON.stringify({
        name: String(payload.name || '').trim(),
        category: String(payload.category || '').trim() || 'Other',
        amount: Number(payload.amount),
        billingCycle: payload.billingCycle || 'monthly',
        nextRenewalDate: payload.nextRenewalDate || null,
        lastChargedDate: payload.lastChargedDate || null,
        status: payload.status || 'active',
        duplicateOf: payload.duplicateOf || null,
        duplicateOfId: payload.duplicateOfId || null,
        confidence: payload.confidence ?? null,
        lastUsedDaysAgo: payload.lastUsedDaysAgo ?? null,
        aiInsight: payload.aiInsight || null,
      }),
    });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('finwise:subscriptions-updated'));
    }
    return created;
  },

  async refreshAnalysis() {
    if (USE_MOCKS) {
      await delay(500);
      const store = getMockStore();
      const hasNotion = store.subscriptions.some((s) => s.name === 'Notion Plus');
      if (!hasNotion) {
        const detected = {
          id: `sub_${Date.now()}`,
          name: 'Notion Plus',
          category: 'Productivity',
          amount: 10.0,
          billingCycle: 'monthly',
          nextRenewalDate: '2026-12-24',
          status: 'active',
          confidence: 0.92,
          lastUsedDaysAgo: 3,
          aiInsight: 'Newly detected recurring charge from transaction patterns.',
        };
        store.subscriptions = [detected, ...store.subscriptions];
        syncSubscriptionBudget(store);
        saveMockStore(store);
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('finwise:subscriptions-updated'));
      }
      return {
        analyzedAt: new Date().toISOString(),
        subscriptions: [...store.subscriptions],
      };
    }

    const res = await request('/subscriptions/refresh', { method: 'POST' });
    const subscriptions = Array.isArray(res) ? res : res?.subscriptions || [];
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('finwise:subscriptions-updated'));
    }
    return {
      analyzedAt: new Date().toISOString(),
      subscriptions,
    };
  },

  async updateStatus(id, status, existingSub = null) {
    if (USE_MOCKS) {
      await delay(150);
      const store = getMockStore();
      store.subscriptions = store.subscriptions.map((sub) =>
        sub.id === id ? { ...sub, status } : sub
      );
      syncSubscriptionBudget(store);
      saveMockStore(store);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('finwise:subscriptions-updated'));
      }
      return store.subscriptions.find((sub) => sub.id === id);
    }

    const current = existingSub || (await request(`/subscriptions/${id}`));
    const updated = await request(`/subscriptions/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        name: current.name,
        category: current.category || 'Other',
        amount: Number(current.amount),
        billingCycle: current.billingCycle || 'monthly',
        nextRenewalDate: current.nextRenewalDate || null,
        lastChargedDate: current.lastChargedDate || null,
        status,
        duplicateOf: current.duplicateOf || null,
        duplicateOfId: current.duplicateOfId || null,
        confidence: current.confidence ?? null,
        lastUsedDaysAgo: current.lastUsedDaysAgo ?? null,
        aiInsight: current.aiInsight || null,
      }),
    });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('finwise:subscriptions-updated'));
    }
    return updated;
  },

  async update(id, payload) {
    if (USE_MOCKS) {
      await delay(150);
      const store = getMockStore();
      let updatedItem = null;
      store.subscriptions = store.subscriptions.map((sub) => {
        if (sub.id !== id) return sub;
        updatedItem = {
          ...sub,
          name: String(payload.name || sub.name).trim(),
          category: String(payload.category || sub.category || 'Other').trim(),
          amount: roundCurrency(Number(payload.amount ?? sub.amount) || 0),
          billingCycle: payload.billingCycle || sub.billingCycle || 'monthly',
          nextRenewalDate: payload.nextRenewalDate ?? sub.nextRenewalDate ?? null,
          status: payload.status || sub.status || 'active',
        };
        return updatedItem;
      });
      syncSubscriptionBudget(store);
      saveMockStore(store);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('finwise:subscriptions-updated'));
      }
      return updatedItem;
    }
    const updated = await request(`/subscriptions/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        name: String(payload.name || '').trim(),
        category: String(payload.category || '').trim() || 'Other',
        amount: Number(payload.amount),
        billingCycle: payload.billingCycle || 'monthly',
        nextRenewalDate: payload.nextRenewalDate || null,
        lastChargedDate: payload.lastChargedDate || null,
        status: payload.status || 'active',
        duplicateOf: payload.duplicateOf || null,
        duplicateOfId: payload.duplicateOfId || null,
        confidence: payload.confidence ?? null,
        lastUsedDaysAgo: payload.lastUsedDaysAgo ?? null,
        aiInsight: payload.aiInsight || null,
      }),
    });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('finwise:subscriptions-updated'));
    }
    return updated;
  },

  async remove(id) {
    if (USE_MOCKS) {
      await delay(120);
      const store = getMockStore();
      store.subscriptions = store.subscriptions.filter((sub) => sub.id !== id);
      syncSubscriptionBudget(store);
      saveMockStore(store);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('finwise:subscriptions-updated'));
      }
      return { deleted: id };
    }
    const res = await request(`/subscriptions/${id}`, { method: 'DELETE' });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('finwise:subscriptions-updated'));
    }
    return res;
  },

  async markPaid(id, options = {}) {
    const actualPaymentDate = options?.paymentDate || getLocalDateString();

    if (USE_MOCKS) {
      await delay(160);
      const store = getMockStore();
      const current = options?.existingSub || store.subscriptions.find((s) => s.id === id);
      if (!current) {
        throw new Error('Subscription not found.');
      }
      if (current.status === 'cancelled') {
        throw new Error('Cancelled subscriptions cannot be marked as paid.');
      }
      if (isSubscriptionPaidForCurrentCycle(current, actualPaymentDate)) {
        throw new Error('This subscription has already been marked as paid for the current billing cycle.');
      }

      const cycleKey = getSubscriptionCycleKey(current, actualPaymentDate);
      const cycleMarker = `[sub:${cycleKey}]`;
      const category = options?.resolvedCategory || current.category || 'Subscriptions';
      const existingTx = store.transactions.find(
        (tx) => tx.type === 'expense' && typeof tx.notes === 'string' && tx.notes.includes(cycleMarker)
      );

      let recordedTx = existingTx;
      if (!recordedTx) {
        recordedTx = {
          id: `tx_sub_${Date.now()}`,
          date: actualPaymentDate,
          merchant: current.name,
          category,
          type: 'expense',
          amount: roundCurrency(Number(current.amount) || 0),
          notes: `Subscription payment (${current.billingCycle || 'monthly'}) ${cycleMarker}`,
        };
        store.transactions = [recordedTx, ...store.transactions];
      }

      const nextRenewalDate = advanceDateByCycle(
        current.nextRenewalDate || actualPaymentDate,
        current.billingCycle || 'monthly'
      );
      let updatedSub = null;
      store.subscriptions = store.subscriptions.map((sub) => {
        if (sub.id !== id) return sub;
        updatedSub = {
          ...sub,
          lastChargedDate: actualPaymentDate,
          nextRenewalDate,
        };
        return updatedSub;
      });
      saveMockStore(store);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('finwise:subscriptions-updated'));
      }
      return { subscription: updatedSub, transaction: recordedTx };
    }

    const current = options?.existingSub || (await request(`/subscriptions/${id}`));
    if (!current) {
      throw new Error('Subscription not found.');
    }
    if (current.status === 'cancelled') {
      throw new Error('Cancelled subscriptions cannot be marked as paid.');
    }
    if (isSubscriptionPaidForCurrentCycle(current, actualPaymentDate)) {
      throw new Error('This subscription has already been marked as paid for the current billing cycle.');
    }

    const cycleKey = getSubscriptionCycleKey(current, actualPaymentDate);
    const cycleMarker = `[sub:${cycleKey}]`;
    const category = String(options?.resolvedCategory || current.category || 'Subscriptions').trim() || 'Subscriptions';
    const existingTxs = await transactionsApi.list();
    const existingForCycle = (existingTxs || []).find(
      (tx) => tx.type === 'expense' && typeof tx.notes === 'string' && tx.notes.includes(cycleMarker)
    );

    const recordedTx =
      existingForCycle ||
      (await transactionsApi.create({
        merchant: current.name,
        category,
        amount: roundCurrency(Number(current.amount) || 0),
        type: 'expense',
        date: actualPaymentDate,
        notes: `Subscription payment (${current.billingCycle || 'monthly'}) ${cycleMarker}`,
      }));

    const nextRenewalDate = advanceDateByCycle(
      current.nextRenewalDate || actualPaymentDate,
      current.billingCycle || 'monthly'
    );
    const updatedSub = await subscriptionsApi.update(id, {
      ...current,
      category: current.category || category,
      lastChargedDate: actualPaymentDate,
      nextRenewalDate,
    });

    return { subscription: updatedSub, transaction: recordedTx };
  },
};

export const planningApi = {
  async getOverview() {
    if (USE_MOCKS) {
      await delay(140);
      const store = getMockStore();
      return {
        cashflow: buildMonthlyCashflow(HISTORICAL_CASHFLOW, store.transactions, 'Dec'),
        budgets: [...store.budgets],
        debts: [...store.debts],
        goals: [...store.goals],
      };
    }
    const [budgets, debts, goals] = await Promise.all([
      request('/budgets'),
      request('/debts'),
      request('/goals'),
    ]);
    return { cashflow: [], budgets, debts, goals };
  },

  async createBudget(payload) {
    if (USE_MOCKS) {
      await delay(150);
      const store = getMockStore();
      const created = {
        id: `bud_${Date.now()}`,
        spent: 0,
        period: 'December 2026',
        ...payload,
        limit: Number(payload.limit),
      };
      store.budgets = [...store.budgets, created];
      saveMockStore(store);
      return created;
    }
    return request('/budgets', {
      method: 'POST',
      body: JSON.stringify({
        category: String(payload.category || '').trim(),
        limit: Number(payload.limit),
        periodKey: payload.periodKey,
        period: payload.period,
      }),
    });
  },

  async updateBudget(id, payload) {
    if (USE_MOCKS) {
      await delay(150);
      const store = getMockStore();
      let updatedItem = null;
      store.budgets = store.budgets.map((b) => {
        if (b.id !== id) return b;
        updatedItem = {
          ...b,
          category: String(payload.category || b.category).trim(),
          limit: Number(payload.limit),
          ...(payload.periodKey ? { periodKey: payload.periodKey } : {}),
          ...(payload.period ? { period: payload.period } : {}),
        };
        return updatedItem;
      });
      saveMockStore(store);
      return updatedItem;
    }
    return request(`/budgets/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        category: String(payload.category || '').trim(),
        limit: Number(payload.limit),
        periodKey: payload.periodKey,
        period: payload.period,
      }),
    });
  },

  async deleteBudget(id) {
    if (USE_MOCKS) {
      await delay(120);
      const store = getMockStore();
      store.budgets = store.budgets.filter((b) => b.id !== id);
      saveMockStore(store);
      return { deleted: id };
    }
    return request(`/budgets/${id}`, { method: 'DELETE' });
  },

  async createGoal(payload) {
    if (USE_MOCKS) {
      await delay(150);
      const store = getMockStore();
      const created = {
        id: `gol_${Date.now()}`,
        currentAmount: Number(payload.currentAmount) || 0,
        targetAmount: Number(payload.targetAmount),
        monthlyContribution: Number(payload.monthlyContribution) || 100,
        name: payload.name,
        targetDate: payload.targetDate,
      };
      store.goals = [...store.goals, created];
      saveMockStore(store);
      return created;
    }
    return request('/goals', {
      method: 'POST',
      body: JSON.stringify({
        name: String(payload.name || '').trim(),
        targetAmount: Number(payload.targetAmount),
        currentAmount: Number(payload.currentAmount) || 0,
        monthlyContribution: Number(payload.monthlyContribution) || 0,
        targetDate: payload.targetDate || null,
      }),
    });
  },

  async contributeGoal(id, amount, existingGoal = null) {
    if (USE_MOCKS) {
      await delay(140);
      const store = getMockStore();
      store.goals = store.goals.map((g) =>
        g.id === id
          ? { ...g, currentAmount: Math.min(g.targetAmount, g.currentAmount + Number(amount)) }
          : g
      );
      saveMockStore(store);
      return store.goals.find((g) => g.id === id);
    }

    const current = existingGoal || (await request(`/goals/${id}`));
    const nextCurrent = roundCurrency(
      Math.min(
        Number(current.targetAmount) || 0,
        (Number(current.currentAmount) || 0) + (Number(amount) || 0)
      )
    );

    return request(`/goals/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        name: current.name,
        targetAmount: Number(current.targetAmount),
        currentAmount: nextCurrent,
        monthlyContribution: Number(current.monthlyContribution) || 0,
        targetDate: current.targetDate || null,
      }),
    });
  },

  async updateGoal(id, payload) {
    if (USE_MOCKS) {
      await delay(140);
      const store = getMockStore();
      let updatedItem = null;
      store.goals = store.goals.map((g) => {
        if (g.id !== id) return g;
        updatedItem = {
          ...g,
          name: String(payload.name || g.name).trim(),
          targetAmount: roundCurrency(Number(payload.targetAmount) || 0),
          currentAmount: roundCurrency(Number(payload.currentAmount) || 0),
          monthlyContribution: roundCurrency(Number(payload.monthlyContribution) || 0),
          targetDate: payload.targetDate || null,
        };
        return updatedItem;
      });
      saveMockStore(store);
      return updatedItem;
    }
    return request(`/goals/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        name: String(payload.name || '').trim(),
        targetAmount: Number(payload.targetAmount),
        currentAmount: Number(payload.currentAmount) || 0,
        monthlyContribution: Number(payload.monthlyContribution) || 0,
        targetDate: payload.targetDate || null,
      }),
    });
  },

  async deleteGoal(id) {
    if (USE_MOCKS) {
      await delay(120);
      const store = getMockStore();
      store.goals = store.goals.filter((g) => g.id !== id);
      saveMockStore(store);
      return { deleted: id };
    }
    return request(`/goals/${id}`, { method: 'DELETE' });
  },

  async createDebt(payload) {
    if (USE_MOCKS) {
      await delay(150);
      const store = getMockStore();
      const balance = roundCurrency(Number(payload.balance) || 0);
      const originalAmount = roundCurrency(
        Math.max(balance, Number(payload.originalAmount) || balance)
      );
      const created = {
        id: `dbt_${Date.now()}`,
        name: String(payload.name || '').trim(),
        lender: String(payload.lender || '').trim(),
        balance,
        originalAmount,
        apr: roundCurrency(Number(payload.apr) || 0),
        minimumPayment: roundCurrency(Number(payload.minimumPayment) || 0),
        dueDate: payload.dueDate || new Date().toISOString().slice(0, 10),
      };
      store.debts = [...store.debts, created];
      saveMockStore(store);
      return created;
    }

    const balance = roundCurrency(Number(payload.balance) || 0);
    const originalAmount = roundCurrency(
      Math.max(balance, Number(payload.originalAmount) || balance)
    );
    return request('/debts', {
      method: 'POST',
      body: JSON.stringify({
        name: String(payload.name || '').trim(),
        lender: String(payload.lender || '').trim(),
        originalAmount,
        balance,
        apr: roundCurrency(Number(payload.apr) || 0),
        minimumPayment: roundCurrency(Number(payload.minimumPayment) || 0),
        dueDate: payload.dueDate || null,
      }),
    });
  },

  async payDebt(id, amount, existingDebt = null) {
    if (USE_MOCKS) {
      await delay(140);
      const store = getMockStore();
      const payment = roundCurrency(Number(amount) || 0);
      store.debts = store.debts.map((d) =>
        d.id === id
          ? { ...d, balance: roundCurrency(Math.max(0, d.balance - payment)) }
          : d
      );
      saveMockStore(store);
      return store.debts.find((d) => d.id === id);
    }

    const current = existingDebt || (await request(`/debts/${id}`));
    const payment = roundCurrency(Number(amount) || 0);
    const nextBalance = roundCurrency(Math.max(0, (Number(current.balance) || 0) - payment));

    return request(`/debts/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        name: current.name,
        lender: current.lender || '',
        originalAmount: Number(current.originalAmount),
        balance: nextBalance,
        apr: Number(current.apr) || 0,
        minimumPayment: Number(current.minimumPayment) || 0,
        dueDate: current.dueDate || null,
      }),
    });
  },

  async updateDebt(id, payload) {
    if (USE_MOCKS) {
      await delay(140);
      const store = getMockStore();
      const balance = roundCurrency(Math.max(0, Number(payload.balance) || 0));
      const originalAmount = roundCurrency(
        Math.max(balance, Number(payload.originalAmount) || balance)
      );
      let updatedItem = null;
      store.debts = store.debts.map((d) => {
        if (d.id !== id) return d;
        updatedItem = {
          ...d,
          name: String(payload.name || d.name).trim(),
          lender: String(payload.lender || '').trim(),
          originalAmount,
          balance,
          apr: roundCurrency(Number(payload.apr) || 0),
          minimumPayment: roundCurrency(Number(payload.minimumPayment) || 0),
          dueDate: payload.dueDate || null,
        };
        return updatedItem;
      });
      saveMockStore(store);
      return updatedItem;
    }
    const balance = roundCurrency(Math.max(0, Number(payload.balance) || 0));
    const originalAmount = roundCurrency(
      Math.max(balance, Number(payload.originalAmount) || balance)
    );
    return request(`/debts/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        name: String(payload.name || '').trim(),
        lender: String(payload.lender || '').trim(),
        originalAmount,
        balance,
        apr: roundCurrency(Number(payload.apr) || 0),
        minimumPayment: roundCurrency(Number(payload.minimumPayment) || 0),
        dueDate: payload.dueDate || null,
      }),
    });
  },

  async deleteDebt(id) {
    if (USE_MOCKS) {
      await delay(120);
      const store = getMockStore();
      store.debts = store.debts.filter((d) => d.id !== id);
      saveMockStore(store);
      return { deleted: id };
    }
    return request(`/debts/${id}`, { method: 'DELETE' });
  },
};

function pluralize(count, singular, plural = `${singular}s`) {
  return count === 1 ? singular : plural;
}

function formatStructuredReply({ heading, bullets, paragraph, wantsBullets, bulletLimit, wantsBoldHeading }) {
  const limitedBullets =
    typeof bulletLimit === 'number' && bulletLimit > 0
      ? bullets.slice(0, bulletLimit)
      : bullets;

  if (wantsBullets || wantsBoldHeading) {
    const headerLine = `**${heading}**\n\n`;
    if (wantsBullets || limitedBullets.length > 0) {
      return `${headerLine}${limitedBullets.map((item) => `- ${item}`).join('\n')}`;
    }
    return `${headerLine}${paragraph}`;
  }

  return paragraph;
}

function buildMockAiReply(prompt, store, currency = 'USD') {
  const text = String(prompt || '').trim();
  const lower = text.toLowerCase();
  const unused = store.subscriptions.filter((s) => s.status === 'unused');
  const duplicates = store.subscriptions.filter((s) => s.status === 'duplicate');
  const subSummary = calculateSubscriptionSummary(store.subscriptions);
  const txSummary = calculateTransactionSummary(store.transactions);

  const wantsBullets = /\bbullet|\bpoints?\b|\blist\b/i.test(text);
  const bulletCountMatch = /\b(\d+)\s*(?:bullet|point)/i.exec(text);
  const bulletLimit = bulletCountMatch ? Number(bulletCountMatch[1]) : null;
  const wantsBoldHeading = /\bbold\s+heading\b|\bheading\b/i.test(text);

  const formatOpts = { wantsBullets, bulletLimit, wantsBoldHeading };

  const unusedNames = unused.map((s) => `${s.name} (${formatExactCurrency(s.amount, currency)}/mo)`).join(', ');
  const dupNames = duplicates.map((s) => `${s.name} (${formatExactCurrency(s.amount, currency)}/mo)`).join(', ');

  // 1. Subscription savings explanation / breakdown
  if (
    (lower.includes('subscription') && (lower.includes('saving') || lower.includes('explain') || lower.includes('breakdown') || lower.includes('summary'))) ||
    (lower.includes('subscription') && (wantsBullets || wantsBoldHeading))
  ) {
    const bullets = [
      `**Unused ${pluralize(subSummary.unusedCount, 'subscription')} (${subSummary.unusedCount}):** ${unusedNames || 'None'} — saving **${formatExactCurrency(subSummary.unusedSavings, currency)}/month**`,
      `**Duplicate ${pluralize(subSummary.duplicateCount, 'plan')} (${subSummary.duplicateCount}):** ${dupNames || 'None'} — saving **${formatExactCurrency(subSummary.duplicateSavings, currency)}/month**`,
      `**Total potential savings:** Addressing ${subSummary.flaggedCount} flagged ${pluralize(subSummary.flaggedCount, 'plan')} saves **${formatExactCurrency(subSummary.potentialSavings, currency)}/month** (**${formatExactCurrency(subSummary.annualPotentialSavings, currency)}/year**) out of ${formatExactCurrency(subSummary.monthlySpend, currency)}/mo active spend`,
    ];

    return {
      content: formatStructuredReply({
        heading: 'Monthly Subscription Savings Breakdown',
        bullets,
        paragraph: `You can save **${formatExactCurrency(subSummary.potentialSavings, currency)}/month (${formatExactCurrency(subSummary.annualPotentialSavings, currency)}/year)** across ${subSummary.flaggedCount} flagged ${pluralize(subSummary.flaggedCount, 'plan')}: ${subSummary.unusedCount} unused ${pluralize(subSummary.unusedCount, 'subscription')} (${formatExactCurrency(subSummary.unusedSavings, currency)}/mo) and ${subSummary.duplicateCount} duplicate ${pluralize(subSummary.duplicateCount, 'plan')} (${formatExactCurrency(subSummary.duplicateSavings, currency)}/mo).`,
        wantsBullets: true,
        bulletLimit: bulletLimit || 3,
        wantsBoldHeading: true,
      }),
      highlights: [],
    };
  }

  // 2. Duplicate subscriptions specifically
  if (lower.includes('duplicate') || lower.includes('overlap') || lower.includes('consolidat')) {
    const dupBullets = duplicates.map(
      (s) => `**${s.name}** (${formatExactCurrency(s.amount, currency)}/mo) overlaps with **${s.duplicateOf || 'another active plan'}**`
    );
    const isBulleted = wantsBullets || wantsBoldHeading;
    return {
      content: formatStructuredReply({
        heading: 'Duplicate Subscription Check',
        bullets: dupBullets.length > 0 ? dupBullets : ['No duplicate subscriptions are currently flagged.'],
        paragraph:
          duplicates.length > 0
            ? `You currently have ${subSummary.duplicateCount} duplicate ${pluralize(subSummary.duplicateCount, 'plan')} (${dupNames}) costing **${formatExactCurrency(subSummary.duplicateSavings, currency)}/month** (${formatExactCurrency(subSummary.duplicateSavings * 12, currency)}/year).`
            : 'All active subscriptions are distinct—no duplicate plans detected right now.',
        ...formatOpts,
      }),
      highlights: isBulleted
        ? []
        : duplicates.map(
            (s) => `${s.name}: overlaps with ${s.duplicateOf || 'existing service'} (${formatExactCurrency(s.amount, currency)}/mo)`
          ),
    };
  }

  // 3. Upcoming renewals
  if (lower.includes('renew') || lower.includes('upcoming') || lower.includes('due date')) {
    const upcoming = store.subscriptions
      .filter((s) => s.status !== 'cancelled')
      .slice()
      .sort((a, b) => new Date(a.nextRenewalDate) - new Date(b.nextRenewalDate))
      .slice(0, 4);
    const renewalBullets = upcoming.map(
      (s) => `**${s.name}** — ${formatExactCurrency(s.amount, currency)}/mo on **${s.nextRenewalDate}** (${s.status})`
    );
    return {
      content: formatStructuredReply({
        heading: 'Upcoming Subscription Renewals',
        bullets: renewalBullets,
        paragraph: `Your next upcoming renewals are: ${upcoming.map((s) => `**${s.name}** (${s.nextRenewalDate}, ${formatExactCurrency(s.amount, currency)})`).join(', ')}.`,
        wantsBullets: wantsBullets || upcoming.length > 0,
        bulletLimit,
        wantsBoldHeading: wantsBoldHeading || wantsBullets,
      }),
      highlights: [],
    };
  }

  // 4. Unused / cancel subscriptions
  if (lower.includes('subscription') || lower.includes('cancel') || lower.includes('unused')) {
    const unusedBullets = unused.map(
      (s) => `**${s.name}** (${formatExactCurrency(s.amount, currency)}/mo) — unused for ${s.lastUsedDaysAgo} days`
    );
    const isBulleted = wantsBullets || wantsBoldHeading;
    return {
      content: formatStructuredReply({
        heading: 'Unused Subscriptions to Review',
        bullets: unusedBullets.length > 0 ? unusedBullets : ['No unused subscriptions are currently flagged.'],
        paragraph: `You currently have ${subSummary.unusedCount} unused ${pluralize(subSummary.unusedCount, 'subscription')} (${unusedNames || 'none'} — ${formatExactCurrency(subSummary.unusedSavings, currency)}/mo) and ${subSummary.duplicateCount} duplicate ${pluralize(subSummary.duplicateCount, 'plan')} (${dupNames || 'none'} — ${formatExactCurrency(subSummary.duplicateSavings, currency)}/mo). Addressing all ${subSummary.flaggedCount} flagged ${pluralize(subSummary.flaggedCount, 'plan')} frees up **${formatExactCurrency(subSummary.potentialSavings, currency)}/month** (${formatExactCurrency(subSummary.annualPotentialSavings, currency)}/year).`,
        ...formatOpts,
      }),
      highlights: isBulleted
        ? []
        : [
            `Unused ${pluralize(subSummary.unusedCount, 'plan')} (${subSummary.unusedCount}): ${formatExactCurrency(subSummary.unusedSavings, currency)}/month`,
            `Duplicate ${pluralize(subSummary.duplicateCount, 'plan')} (${subSummary.duplicateCount}): ${formatExactCurrency(subSummary.duplicateSavings, currency)}/month`,
          ],
    };
  }

  // 5. Debt payoff
  if (lower.includes('debt') || lower.includes('loan') || lower.includes('credit') || lower.includes('apr')) {
    const sortedDebts = [...store.debts].sort((a, b) => b.apr - a.apr);
    const highest = sortedDebts[0];
    const next = sortedDebts[1];
    const debtBullets = sortedDebts.map(
      (d, idx) => `**Priority ${idx + 1}: ${d.name}** — ${formatCurrency(d.balance, currency)} balance at **${d.apr}% APR** (min ${formatCurrency(d.minimumPayment, currency)}/mo)`
    );
    const isBulleted = wantsBullets || wantsBoldHeading;
    return {
      content: formatStructuredReply({
        heading: 'Debt Avalanche Payoff Strategy',
        bullets: debtBullets,
        paragraph: highest
          ? `Using the **avalanche method**, direct extra monthly savings toward your **${highest.name} (${formatCurrency(highest.balance, currency)} at ${highest.apr}% APR)**${next ? ` before accelerating ${next.name} (${next.apr}% APR)` : ''}. Redirecting your ${formatExactCurrency(subSummary.potentialSavings, currency)}/month subscription savings speeds up payoff significantly.`
          : 'You currently have no tracked debts.',
        ...formatOpts,
      }),
      highlights: isBulleted
        ? []
        : sortedDebts.map((d, idx) => `Priority ${idx + 1}: ${d.name} — ${d.apr}% APR`),
    };
  }

  // 6. Savings goals
  if (lower.includes('goal') || lower.includes('target') || lower.includes('emergency')) {
    const goalBullets = store.goals.map((g) => {
      const pct = Math.round((g.currentAmount / Math.max(g.targetAmount, 1)) * 100);
      return `**${g.name}:** ${formatCurrency(g.currentAmount, currency)} / ${formatCurrency(g.targetAmount, currency)} (**${pct}%**) • Target ${g.targetDate}`;
    });
    return {
      content: formatStructuredReply({
        heading: 'Savings Goals Progress',
        bullets: goalBullets,
        paragraph: `You are tracking ${store.goals.length} savings ${pluralize(store.goals.length, 'goal')}. Adding your ${formatExactCurrency(subSummary.potentialSavings, currency)}/mo subscription savings would boost goal funding immediately.`,
        wantsBullets: true,
        bulletLimit,
        wantsBoldHeading: wantsBoldHeading || true,
      }),
      highlights: [],
    };
  }

  // 7. Budgets & spending limits
  if (lower.includes('budget') || lower.includes('overspent') || lower.includes('limit')) {
    const overBudget = store.budgets.filter((b) => b.spent > b.limit);
    const nearBudget = store.budgets.filter(
      (b) => b.spent <= b.limit && b.spent / Math.max(b.limit, 1) >= 0.85
    );
    const onTrack = store.budgets.filter(
      (b) => b.spent / Math.max(b.limit, 1) < 0.85
    );
    const attention = [...overBudget, ...nearBudget];
    const budgetBullets = store.budgets.map((b) => {
      const pct = Math.round((b.spent / Math.max(b.limit, 1)) * 100);
      return `**${b.category}:** ${formatExactCurrency(b.spent, currency)} / ${formatExactCurrency(b.limit, currency)} (${pct}%)`;
    });
    const isBulleted = wantsBullets || wantsBoldHeading;

    return {
      content: formatStructuredReply({
        heading: 'Monthly Budget Status',
        bullets: budgetBullets,
        paragraph:
          overBudget.length > 0
            ? `Your **${overBudget.map((b) => b.category).join(', ')}** ${pluralize(overBudget.length, 'budget')} ${overBudget.length === 1 ? 'is' : 'are'} currently over target (${overBudget.map((b) => `${formatExactCurrency(b.spent, currency)} vs ${formatExactCurrency(b.limit, currency)}`).join(', ')}). Addressing ${subSummary.flaggedCount} flagged ${pluralize(subSummary.flaggedCount, 'subscription')} (${formatExactCurrency(subSummary.potentialSavings, currency)}/mo) brings Subscriptions well under budget.`
            : 'All of your category budgets are currently within their monthly limits.',
        ...formatOpts,
      }),
      highlights: isBulleted
        ? []
        : [
            onTrack.length > 0
              ? `On track: ${onTrack.map((b) => `${b.category} (${Math.round((b.spent / Math.max(b.limit, 1)) * 100)}%)`).join(', ')}`
              : 'No categories under 85% yet',
            attention.length > 0
              ? `Needs attention: ${attention.map((b) => `${b.category} (${Math.round((b.spent / Math.max(b.limit, 1)) * 100)}%)`).join(', ')}`
              : 'No budget overruns detected',
          ],
    };
  }

  // 8. Income, expenses, cashflow, transactions
  if (
    lower.includes('transaction') ||
    lower.includes('income') ||
    lower.includes('expense') ||
    lower.includes('cashflow') ||
    lower.includes('spend') ||
    lower.includes('save')
  ) {
    const cashflowBullets = [
      `**Monthly Income:** ${formatExactCurrency(txSummary.income, currency)}`,
      `**Logged Expenses:** ${formatExactCurrency(txSummary.expenses, currency)} across ${txSummary.activeExpenseCategoryCount} categories`,
      `**Net Cashflow:** ${formatExactCurrency(txSummary.net, currency)} (**${txSummary.savingsRate}%** savings rate)`,
    ];
    const isBulleted = wantsBullets || wantsBoldHeading;
    return {
      content: formatStructuredReply({
        heading: 'December Cashflow Summary',
        bullets: cashflowBullets,
        paragraph: `So far in December, you have **${formatExactCurrency(txSummary.income, currency)}** in income and **${formatExactCurrency(txSummary.expenses, currency)}** in logged expenses, leaving **${formatExactCurrency(txSummary.net, currency)}** net cashflow (**${txSummary.savingsRate}% savings rate**).`,
        ...formatOpts,
      }),
      highlights: isBulleted
        ? []
        : [`Potential extra savings from subscriptions: ${formatExactCurrency(subSummary.potentialSavings, currency)}/month`],
    };
  }

  // 9. General fallback
  const primaryGoal = store.goals[0];
  const goalPct = primaryGoal
    ? Math.round((primaryGoal.currentAmount / Math.max(primaryGoal.targetAmount, 1)) * 100)
    : 0;
  const isBulleted = wantsBullets || wantsBoldHeading;

  return {
    content: formatStructuredReply({
      heading: 'FinWise AI Financial Snapshot',
      bullets: [
        `**Cashflow:** ${formatExactCurrency(txSummary.income, currency)} income vs ${formatExactCurrency(txSummary.expenses, currency)} expenses (${txSummary.savingsRate}% savings rate)`,
        `**Flagged Subscriptions:** ${subSummary.flaggedCount} ${pluralize(subSummary.flaggedCount, 'plan')} (${formatExactCurrency(subSummary.potentialSavings, currency)}/mo potential savings)`,
        primaryGoal
          ? `**Top Goal (${primaryGoal.name}):** ${goalPct}% funded (${formatCurrency(primaryGoal.currentAmount, currency)} / ${formatCurrency(primaryGoal.targetAmount, currency)})`
          : '**Goals:** Add a savings goal in Budgets & Goals to track progress',
      ],
      paragraph: `Based on your December cashflow (${formatExactCurrency(txSummary.income, currency)} income vs ${formatExactCurrency(txSummary.expenses, currency)} logged expenses so far), your projected savings rate is **${txSummary.savingsRate}%**. Ask me about **unused subscriptions**, **subscription savings breakdown**, **upcoming renewals**, **budgets**, **goals**, or **debt payoff strategy** for a tailored plan.`,
      ...formatOpts,
    }),
    highlights: isBulleted
      ? []
      : [
          `Potential monthly savings from flagged ${pluralize(subSummary.flaggedCount, 'subscription')}: ${formatExactCurrency(subSummary.potentialSavings, currency)} (${formatExactCurrency(subSummary.unusedSavings, currency)} unused + ${formatExactCurrency(subSummary.duplicateSavings, currency)} duplicate)`,
          primaryGoal
            ? `${primaryGoal.name} progress: ${goalPct}% funded (${formatCurrency(primaryGoal.currentAmount, currency)} / ${formatCurrency(primaryGoal.targetAmount, currency)})`
            : 'Add a savings goal in Budgets & Goals to track progress',
        ],
  };
}

export const assistantApi = {
  async listSessions() {
    if (USE_MOCKS) {
      await delay(80);
      return [{ id: 'default', title: 'New chat', createdAt: new Date().toISOString() }];
    }
    return request('/assistant/sessions');
  },

  async createSession(title = 'New chat') {
    if (USE_MOCKS) {
      await delay(80);
      return { id: `sess_${Date.now()}`, title, createdAt: new Date().toISOString() };
    }
    return request('/assistant/sessions', {
      method: 'POST',
      body: JSON.stringify({ title }),
    });
  },

  async getMessages(sessionId = 'default', options = {}) {
    if (USE_MOCKS) {
      await delay(120);
      const store = getMockStore();
      const storedUser = getStoredUser();
      const activeUserName =
        options?.userName !== undefined
          ? options.userName
          : storedUser?.name || store.userProfile?.name || '';
      const activeCurrency =
        options?.currency ||
        storedUser?.settings?.currency ||
        store.userSettings?.currency ||
        DEFAULT_USER_SETTINGS.currency;
      const dynamicGreeting = buildInitialAssistantGreeting(
        store.subscriptions,
        store.budgets,
        activeUserName,
        activeCurrency
      );
      const hasGreeting = store.messages.some((m) => m.id === 'msg_01');
      const syncedMessages = hasGreeting
        ? store.messages.map((m) => (m.id === 'msg_01' ? dynamicGreeting : m))
        : [dynamicGreeting, ...store.messages];
      store.messages = syncedMessages;
      saveMockStore(store);
      return [...syncedMessages];
    }

    try {
      return await request(`/assistant/sessions/${sessionId}/messages`);
    } catch (err) {
      // Backend returns 404 "No sessions found" for a brand-new user with zero chat history
      if (err?.status === 404 && sessionId === 'default') {
        return [];
      }
      throw err;
    }
  },

  async sendMessage(message, options = {}) {
    const userMsg = {
      id: `msg_u_${Date.now()}`,
      role: 'user',
      timestamp: new Date().toISOString(),
      content: message,
    };

    if (USE_MOCKS) {
      await delay(420);
      const store = getMockStore();
      const storedUser = getStoredUser();
      const activeCurrency =
        options?.currency ||
        storedUser?.settings?.currency ||
        store.userSettings?.currency ||
        DEFAULT_USER_SETTINGS.currency;
      const reply = buildMockAiReply(message, store, activeCurrency);
      const assistantMsg = {
        id: `msg_a_${Date.now() + 1}`,
        role: 'assistant',
        timestamp: new Date().toISOString(),
        ...reply,
      };
      store.messages = [...store.messages, userMsg, assistantMsg];
      saveMockStore(store);
      return { userMessage: userMsg, assistantMessage: assistantMsg };
    }

    const payload = { message };
    if (options?.sessionId && options.sessionId !== 'default') {
      payload.sessionId = options.sessionId;
    }
    return request('/assistant/messages', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};

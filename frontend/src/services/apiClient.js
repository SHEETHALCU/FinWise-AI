import {
  buildMonthlyCashflow,
  calculateSubscriptionSummary,
  calculateTransactionSummary,
  roundCurrency,
} from '../utils/finance';
import { formatExactCurrency } from '../utils/formatters';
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

// Integration guide (§1): allow standalone local dev with mocks until backend is merged
export const USE_MOCKS = import.meta.env.VITE_USE_MOCKS !== 'false';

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
      throw new Error(errorPayload.message || 'Session expired. Please sign in again.');
    }

    throw new Error(errorPayload.message || `Request failed (${response.status})`);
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
      return {
        token: 'mock-jwt-finwise-token',
        user: { ...matchedUser },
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
        user: { ...nextProfile },
      };
    }
    return request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
  },
};

export const settingsApi = {
  async getSettings() {
    if (USE_MOCKS) {
      await delay(100);
      const store = getMockStore();
      return {
        profile: { ...store.userProfile },
        settings: { ...store.userSettings },
      };
    }
    let storedUser = null;
    try {
      storedUser = JSON.parse(localStorage.getItem('finwise_user') || 'null');
    } catch {
      storedUser = null;
    }
    return {
      profile: storedUser || { ...MOCK_USER },
      settings: { ...DEFAULT_USER_SETTINGS },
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
      return { ...updated };
    }
    throw new Error('Profile updates require the /api/v1/users/* backend endpoint to be connected.');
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
    throw new Error('Preferences sync requires the /api/v1/users/* backend endpoint to be connected.');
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
    throw new Error('Password updates require the /api/v1/users/* or /api/v1/auth/* backend endpoint to be connected.');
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
      body: JSON.stringify(payload),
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
    return request('/transactions/import', {
      method: 'POST',
      body: JSON.stringify({ rows }),
    });
  },
};

export const subscriptionsApi = {
  async list() {
    if (USE_MOCKS) {
      await delay(150);
      return [...getMockStore().subscriptions];
    }
    return request('/subscriptions');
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
      return {
        analyzedAt: new Date().toISOString(),
        subscriptions: [...store.subscriptions],
      };
    }
    return request('/subscriptions/refresh', { method: 'POST' });
  },

  async updateStatus(id, status) {
    if (USE_MOCKS) {
      await delay(150);
      const store = getMockStore();
      store.subscriptions = store.subscriptions.map((sub) =>
        sub.id === id ? { ...sub, status } : sub
      );
      syncSubscriptionBudget(store);
      saveMockStore(store);
      return store.subscriptions.find((sub) => sub.id === id);
    }
    return request(`/subscriptions/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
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
      body: JSON.stringify(payload),
    });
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
      body: JSON.stringify(payload),
    });
  },

  async contributeGoal(id, amount) {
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
    return request(`/goals/${id}/contribute`, {
      method: 'POST',
      body: JSON.stringify({ amount: Number(amount) }),
    });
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
    return request('/debts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async payDebt(id, amount) {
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
    throw new Error(
      'Debt payment sync requires the /api/v1/debts/* backend payment contract to be confirmed.'
    );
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

function buildMockAiReply(prompt, store) {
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

  const unusedNames = unused.map((s) => `${s.name} (${formatExactCurrency(s.amount)}/mo)`).join(', ');
  const dupNames = duplicates.map((s) => `${s.name} (${formatExactCurrency(s.amount)}/mo)`).join(', ');

  // 1. Subscription savings explanation / breakdown
  if (
    (lower.includes('subscription') && (lower.includes('saving') || lower.includes('explain') || lower.includes('breakdown') || lower.includes('summary'))) ||
    (lower.includes('subscription') && (wantsBullets || wantsBoldHeading))
  ) {
    const bullets = [
      `**Unused ${pluralize(subSummary.unusedCount, 'subscription')} (${subSummary.unusedCount}):** ${unusedNames || 'None'} — saving **${formatExactCurrency(subSummary.unusedSavings)}/month**`,
      `**Duplicate ${pluralize(subSummary.duplicateCount, 'plan')} (${subSummary.duplicateCount}):** ${dupNames || 'None'} — saving **${formatExactCurrency(subSummary.duplicateSavings)}/month**`,
      `**Total potential savings:** Addressing ${subSummary.flaggedCount} flagged ${pluralize(subSummary.flaggedCount, 'plan')} saves **${formatExactCurrency(subSummary.potentialSavings)}/month** (**${formatExactCurrency(subSummary.annualPotentialSavings)}/year**) out of ${formatExactCurrency(subSummary.monthlySpend)}/mo active spend`,
    ];

    return {
      content: formatStructuredReply({
        heading: 'Monthly Subscription Savings Breakdown',
        bullets,
        paragraph: `You can save **${formatExactCurrency(subSummary.potentialSavings)}/month (${formatExactCurrency(subSummary.annualPotentialSavings)}/year)** across ${subSummary.flaggedCount} flagged ${pluralize(subSummary.flaggedCount, 'plan')}: ${subSummary.unusedCount} unused ${pluralize(subSummary.unusedCount, 'subscription')} (${formatExactCurrency(subSummary.unusedSavings)}/mo) and ${subSummary.duplicateCount} duplicate ${pluralize(subSummary.duplicateCount, 'plan')} (${formatExactCurrency(subSummary.duplicateSavings)}/mo).`,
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
      (s) => `**${s.name}** (${formatExactCurrency(s.amount)}/mo) overlaps with **${s.duplicateOf || 'another active plan'}**`
    );
    const isBulleted = wantsBullets || wantsBoldHeading;
    return {
      content: formatStructuredReply({
        heading: 'Duplicate Subscription Check',
        bullets: dupBullets.length > 0 ? dupBullets : ['No duplicate subscriptions are currently flagged.'],
        paragraph:
          duplicates.length > 0
            ? `You currently have ${subSummary.duplicateCount} duplicate ${pluralize(subSummary.duplicateCount, 'plan')} (${dupNames}) costing **${formatExactCurrency(subSummary.duplicateSavings)}/month** (${formatExactCurrency(subSummary.duplicateSavings * 12)}/year).`
            : 'All active subscriptions are distinct—no duplicate plans detected right now.',
        ...formatOpts,
      }),
      highlights: isBulleted
        ? []
        : duplicates.map(
            (s) => `${s.name}: overlaps with ${s.duplicateOf || 'existing service'} (${formatExactCurrency(s.amount)}/mo)`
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
      (s) => `**${s.name}** — ${formatExactCurrency(s.amount)}/mo on **${s.nextRenewalDate}** (${s.status})`
    );
    return {
      content: formatStructuredReply({
        heading: 'Upcoming Subscription Renewals',
        bullets: renewalBullets,
        paragraph: `Your next upcoming renewals are: ${upcoming.map((s) => `**${s.name}** (${s.nextRenewalDate}, ${formatExactCurrency(s.amount)})`).join(', ')}.`,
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
      (s) => `**${s.name}** (${formatExactCurrency(s.amount)}/mo) — unused for ${s.lastUsedDaysAgo} days`
    );
    const isBulleted = wantsBullets || wantsBoldHeading;
    return {
      content: formatStructuredReply({
        heading: 'Unused Subscriptions to Review',
        bullets: unusedBullets.length > 0 ? unusedBullets : ['No unused subscriptions are currently flagged.'],
        paragraph: `You currently have ${subSummary.unusedCount} unused ${pluralize(subSummary.unusedCount, 'subscription')} (${unusedNames || 'none'} — ${formatExactCurrency(subSummary.unusedSavings)}/mo) and ${subSummary.duplicateCount} duplicate ${pluralize(subSummary.duplicateCount, 'plan')} (${dupNames || 'none'} — ${formatExactCurrency(subSummary.duplicateSavings)}/mo). Addressing all ${subSummary.flaggedCount} flagged ${pluralize(subSummary.flaggedCount, 'plan')} frees up **${formatExactCurrency(subSummary.potentialSavings)}/month** (${formatExactCurrency(subSummary.annualPotentialSavings)}/year).`,
        ...formatOpts,
      }),
      highlights: isBulleted
        ? []
        : [
            `Unused ${pluralize(subSummary.unusedCount, 'plan')} (${subSummary.unusedCount}): ${formatExactCurrency(subSummary.unusedSavings)}/month`,
            `Duplicate ${pluralize(subSummary.duplicateCount, 'plan')} (${subSummary.duplicateCount}): ${formatExactCurrency(subSummary.duplicateSavings)}/month`,
          ],
    };
  }

  // 5. Debt payoff
  if (lower.includes('debt') || lower.includes('loan') || lower.includes('credit') || lower.includes('apr')) {
    const sortedDebts = [...store.debts].sort((a, b) => b.apr - a.apr);
    const highest = sortedDebts[0];
    const next = sortedDebts[1];
    const debtBullets = sortedDebts.map(
      (d, idx) => `**Priority ${idx + 1}: ${d.name}** — $${d.balance.toLocaleString()} balance at **${d.apr}% APR** (min $${d.minimumPayment}/mo)`
    );
    const isBulleted = wantsBullets || wantsBoldHeading;
    return {
      content: formatStructuredReply({
        heading: 'Debt Avalanche Payoff Strategy',
        bullets: debtBullets,
        paragraph: highest
          ? `Using the **avalanche method**, direct extra monthly savings toward your **${highest.name} ($${highest.balance.toLocaleString()} at ${highest.apr}% APR)**${next ? ` before accelerating ${next.name} (${next.apr}% APR)` : ''}. Redirecting your ${formatExactCurrency(subSummary.potentialSavings)}/month subscription savings speeds up payoff significantly.`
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
      return `**${g.name}:** $${g.currentAmount.toLocaleString()} / $${g.targetAmount.toLocaleString()} (**${pct}%**) • Target ${g.targetDate}`;
    });
    return {
      content: formatStructuredReply({
        heading: 'Savings Goals Progress',
        bullets: goalBullets,
        paragraph: `You are tracking ${store.goals.length} savings ${pluralize(store.goals.length, 'goal')}. Adding your ${formatExactCurrency(subSummary.potentialSavings)}/mo subscription savings would boost goal funding immediately.`,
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
      return `**${b.category}:** ${formatExactCurrency(b.spent)} / ${formatExactCurrency(b.limit)} (${pct}%)`;
    });
    const isBulleted = wantsBullets || wantsBoldHeading;

    return {
      content: formatStructuredReply({
        heading: 'Monthly Budget Status',
        bullets: budgetBullets,
        paragraph:
          overBudget.length > 0
            ? `Your **${overBudget.map((b) => b.category).join(', ')}** ${pluralize(overBudget.length, 'budget')} ${overBudget.length === 1 ? 'is' : 'are'} currently over target (${overBudget.map((b) => `${formatExactCurrency(b.spent)} vs ${formatExactCurrency(b.limit)}`).join(', ')}). Addressing ${subSummary.flaggedCount} flagged ${pluralize(subSummary.flaggedCount, 'subscription')} (${formatExactCurrency(subSummary.potentialSavings)}/mo) brings Subscriptions well under budget.`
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
      `**Monthly Income:** ${formatExactCurrency(txSummary.income)}`,
      `**Logged Expenses:** ${formatExactCurrency(txSummary.expenses)} across ${txSummary.activeExpenseCategoryCount} categories`,
      `**Net Cashflow:** ${formatExactCurrency(txSummary.net)} (**${txSummary.savingsRate}%** savings rate)`,
    ];
    const isBulleted = wantsBullets || wantsBoldHeading;
    return {
      content: formatStructuredReply({
        heading: 'December Cashflow Summary',
        bullets: cashflowBullets,
        paragraph: `So far in December, you have **${formatExactCurrency(txSummary.income)}** in income and **${formatExactCurrency(txSummary.expenses)}** in logged expenses, leaving **${formatExactCurrency(txSummary.net)}** net cashflow (**${txSummary.savingsRate}% savings rate**).`,
        ...formatOpts,
      }),
      highlights: isBulleted
        ? []
        : [`Potential extra savings from subscriptions: ${formatExactCurrency(subSummary.potentialSavings)}/month`],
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
        `**Cashflow:** ${formatExactCurrency(txSummary.income)} income vs ${formatExactCurrency(txSummary.expenses)} expenses (${txSummary.savingsRate}% savings rate)`,
        `**Flagged Subscriptions:** ${subSummary.flaggedCount} ${pluralize(subSummary.flaggedCount, 'plan')} (${formatExactCurrency(subSummary.potentialSavings)}/mo potential savings)`,
        primaryGoal
          ? `**Top Goal (${primaryGoal.name}):** ${goalPct}% funded ($${primaryGoal.currentAmount.toLocaleString()} / $${primaryGoal.targetAmount.toLocaleString()})`
          : '**Goals:** Add a savings goal in Budgets & Goals to track progress',
      ],
      paragraph: `Based on your December cashflow (${formatExactCurrency(txSummary.income)} income vs ${formatExactCurrency(txSummary.expenses)} logged expenses so far), your projected savings rate is **${txSummary.savingsRate}%**. Ask me about **unused subscriptions**, **subscription savings breakdown**, **upcoming renewals**, **budgets**, **goals**, or **debt payoff strategy** for a tailored plan.`,
      ...formatOpts,
    }),
    highlights: isBulleted
      ? []
      : [
          `Potential monthly savings from flagged ${pluralize(subSummary.flaggedCount, 'subscription')}: ${formatExactCurrency(subSummary.potentialSavings)} (${formatExactCurrency(subSummary.unusedSavings)} unused + ${formatExactCurrency(subSummary.duplicateSavings)} duplicate)`,
          primaryGoal
            ? `${primaryGoal.name} progress: ${goalPct}% funded ($${primaryGoal.currentAmount.toLocaleString()} / $${primaryGoal.targetAmount.toLocaleString()})`
            : 'Add a savings goal in Budgets & Goals to track progress',
        ],
  };
}

export const assistantApi = {
  async getMessages(sessionId = 'default') {
    if (USE_MOCKS) {
      await delay(120);
      const store = getMockStore();
      const dynamicGreeting = buildInitialAssistantGreeting(
        store.subscriptions,
        store.budgets
      );
      const syncedMessages = store.messages.map((m) =>
        m.id === 'msg_01' ? dynamicGreeting : m
      );
      store.messages = syncedMessages;
      saveMockStore(store);
      return [...syncedMessages];
    }
    return request(`/assistant/sessions/${sessionId}/messages`);
  },

  async sendMessage(message) {
    const userMsg = {
      id: `msg_u_${Date.now()}`,
      role: 'user',
      timestamp: new Date().toISOString(),
      content: message,
    };

    if (USE_MOCKS) {
      await delay(420);
      const store = getMockStore();
      const reply = buildMockAiReply(message, store);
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

    return request('/assistant/messages', {
      method: 'POST',
      body: JSON.stringify({ message }),
    });
  },
};

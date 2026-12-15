import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';

function renderWithRoute(initialRoute = '/login') {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[initialRoute]}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>
  );
}

describe('FinWise AI Frontend', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('redirects unauthenticated users to the login screen', () => {
    renderWithRoute('/dashboard');
    expect(screen.getByText(/Welcome back/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sign In/i })).toBeInTheDocument();
  });

  it('validates login fields and toggles password visibility', async () => {
    const user = userEvent.setup();
    renderWithRoute('/login');

    const emailInput = screen.getByLabelText(/Email Address/i);
    const passwordInput = screen.getByLabelText(/^Password$/i);

    await user.clear(emailInput);
    await user.type(emailInput, 'not-an-email');
    await user.clear(passwordInput);
    await user.type(passwordInput, '123');

    await user.click(screen.getByRole('button', { name: /Sign In/i }));

    expect(screen.getByText(/Enter a valid email address\./i)).toBeInTheDocument();
    expect(screen.getByText(/Password must be at least 6 characters\./i)).toBeInTheDocument();

    expect(passwordInput).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: /Show password/i }));
    expect(passwordInput).toHaveAttribute('type', 'text');
  });

  it('signs in and renders the Financial Overview dashboard', async () => {
    const user = userEvent.setup();
    renderWithRoute('/login');

    await user.click(screen.getByRole('button', { name: /Sign In/i }));

    await waitFor(
      () => {
        expect(screen.getByRole('heading', { name: /Financial Overview/i })).toBeInTheDocument();
        expect(screen.getByText(/AI Subscription Alert: 5 subscriptions need your review/i)).toBeInTheDocument();
        expect(screen.getByText(/\+5\.9%/i)).toBeInTheDocument();
        expect(screen.getByText(/\$137\.95\/month/i)).toBeInTheDocument();
        expect(screen.getByText(/3 unused \(\$110\.97\/mo\)/i)).toBeInTheDocument();
        expect(screen.getByText(/2 duplicate \(\$26\.98\/mo\)/i)).toBeInTheDocument();
      },
      { timeout: 3000 }
    );
  });

  it('validates registration password mismatch and registers a new user', async () => {
    const user = userEvent.setup();
    renderWithRoute('/register');

    expect(screen.getByText(/Create your FinWise account/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Full Name/i), 'Sheethal Rao');
    await user.type(screen.getByLabelText(/Email Address/i), 'sheethal@finwise.ai');
    await user.type(screen.getByLabelText(/^Password$/i), 'StrongPass1');
    await user.type(screen.getByLabelText(/^Confirm Password$/i), 'Mismatch1');

    await user.click(screen.getByRole('button', { name: /Create Account/i }));
    expect(screen.getByText(/Passwords do not match\./i)).toBeInTheDocument();

    const confirmInput = screen.getByLabelText(/^Confirm Password$/i);
    await user.clear(confirmInput);
    await user.type(confirmInput, 'StrongPass1');
    await user.click(screen.getByRole('button', { name: /Create Account/i }));

    await waitFor(
      () => {
        expect(screen.getByRole('heading', { name: /Financial Overview/i })).toBeInTheDocument();
      },
      { timeout: 3000 }
    );
  });

  it('renders Subscriptions with flagged unused and duplicate plans', async () => {
    localStorage.setItem('finwise_token', 'mock-token');
    localStorage.setItem(
      'finwise_user',
      JSON.stringify({ id: 'usr_1', name: 'Aarav Sharma', email: 'aarav@finwise.ai' })
    );

    renderWithRoute('/subscriptions');

    await waitFor(() => {
      expect(screen.getByText(/Adobe Creative Cloud/i)).toBeInTheDocument();
    });
    expect(screen.getAllByText(/Dropbox Plus/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/\$157\.94/)).toBeInTheDocument();
    expect(screen.getByText(/5 plans/i)).toBeInTheDocument();
    expect(screen.getByText(/3 unused \(\$110\.97\/mo\)/i)).toBeInTheDocument();
    expect(screen.getByText(/\$1,655\.40/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Run AI Subscription Scan/i })).toBeInTheDocument();
  });

  it('shows consistent expense totals on Transactions and accurate initial AI Assistant summary', async () => {
    localStorage.setItem('finwise_token', 'mock-token');
    localStorage.setItem(
      'finwise_user',
      JSON.stringify({ id: 'usr_1', name: 'Aarav Sharma', email: 'aarav@finwise.ai' })
    );

    const { unmount } = renderWithRoute('/transactions');
    await waitFor(() => {
      expect(screen.getByText(/-\$2,122\.92/)).toBeInTheDocument();
    });
    unmount();

    renderWithRoute('/assistant');
    await waitFor(() => {
      expect(screen.getByText(/\$137\.95\/month \(\$1,655\.40\/year\)/i)).toBeInTheDocument();
    });
  });

  it('handles HTTP 401 by clearing stale tokens and redirecting to login without interfering with auth routes', async () => {
    vi.stubEnv('VITE_USE_MOCKS', 'false');
    vi.resetModules();

    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ message: 'Token expired' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const { transactionsApi: liveTransactionsApi, authApi: liveAuthApi } = await import(
      '../services/apiClient'
    );
    const { AuthProvider: LiveAuthProvider } = await import('../context/AuthContext');
    const { AppRoutes: LiveAppRoutes } = await import('../App');

    localStorage.setItem('finwise_token', 'stale-jwt');
    localStorage.setItem(
      'finwise_user',
      JSON.stringify({ id: 'usr_1', name: 'Aarav Sharma', email: 'aarav@finwise.ai' })
    );

    render(
      <LiveAuthProvider>
        <MemoryRouter initialEntries={['/transactions']}>
          <LiveAppRoutes />
        </MemoryRouter>
      </LiveAuthProvider>
    );

    await expect(liveTransactionsApi.list()).rejects.toThrow(/Token expired/i);

    await waitFor(() => {
      expect(screen.getByText(/Welcome back/i)).toBeInTheDocument();
    });
    expect(localStorage.getItem('finwise_token')).toBeNull();
    expect(localStorage.getItem('finwise_user')).toBeNull();

    // Login 401 should surface error without clearing or looping
    await expect(
      liveAuthApi.login({ email: 'aarav@finwise.ai', password: 'wrong' })
    ).rejects.toThrow(/Token expired/i);

    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('wires all live backend endpoints to 9b12094 contracts without mock fallback on failures', async () => {
    vi.stubEnv('VITE_USE_MOCKS', 'false');
    vi.resetModules();

    const fetchMock = vi.fn(async (url, opts = {}) => {
      if (url.endsWith('/users/me') && (!opts.method || opts.method === 'GET')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            id: 'u1',
            name: 'Backend User',
            email: 'backend@finwise.ai',
            monthlyIncomeTarget: 7000,
            settings: { currency: 'INR', renewalAlerts: true, renewalAlertDays: 5, budgetAlerts: true, aiWeeklyDigest: false },
          }),
        };
      }
      if (url.endsWith('/users/me') && opts.method === 'PUT') {
        const body = JSON.parse(opts.body);
        return {
          ok: true,
          status: 200,
          json: async () => ({ id: 'u1', email: 'backend@finwise.ai', ...body }),
        };
      }
      if (url.endsWith('/users/me/preferences') && opts.method === 'PATCH') {
        return { ok: true, status: 200, json: async () => JSON.parse(opts.body) };
      }
      if (url.endsWith('/transactions') && opts.method === 'POST') {
        const body = JSON.parse(opts.body);
        return { ok: true, status: 201, json: async () => ({ id: 'tx_live_1', ...body }) };
      }
      if (url.endsWith('/budgets')) {
        return {
          ok: true,
          status: 200,
          json: async () => [{ id: 'bud_live', category: 'Groceries', limit: 600, spent: 200 }],
        };
      }
      if (url.endsWith('/debts') && (!opts.method || opts.method === 'GET')) {
        return {
          ok: true,
          status: 200,
          json: async () => [
            {
              id: 'dbt_live',
              name: 'Card',
              lender: 'Bank',
              originalAmount: 1000,
              balance: 400,
              apr: 18,
              minimumPayment: 50,
              dueDate: '2026-12-20',
            },
          ],
        };
      }
      if (url.endsWith('/debts/dbt_live') && opts.method === 'PUT') {
        return {
          ok: true,
          status: 200,
          json: async () => ({ id: 'dbt_live', ...JSON.parse(opts.body) }),
        };
      }
      if (url.endsWith('/goals') && (!opts.method || opts.method === 'GET')) {
        return {
          ok: true,
          status: 200,
          json: async () => [
            {
              id: 'gol_live',
              name: 'Emergency Fund',
              targetAmount: 5000,
              currentAmount: 1000,
              monthlyContribution: 200,
              targetDate: '2027-06-01',
            },
          ],
        };
      }
      if (url.endsWith('/goals/gol_live') && opts.method === 'PUT') {
        return {
          ok: true,
          status: 200,
          json: async () => ({ id: 'gol_live', ...JSON.parse(opts.body) }),
        };
      }
      if (url.endsWith('/subscriptions') && (!opts.method || opts.method === 'GET')) {
        return {
          ok: true,
          status: 200,
          json: async () => [
            {
              id: 'sub_live',
              name: 'Spotify',
              category: 'Entertainment',
              amount: 14.99,
              billingCycle: 'monthly',
              status: 'unused',
            },
          ],
        };
      }
      if (url.endsWith('/subscriptions/sub_live') && opts.method === 'PUT') {
        return {
          ok: true,
          status: 200,
          json: async () => ({ id: 'sub_live', ...JSON.parse(opts.body) }),
        };
      }
      if (url.endsWith('/subscriptions/refresh') && opts.method === 'POST') {
        return {
          ok: true,
          status: 200,
          json: async () => [{ id: 'sub_live', name: 'Spotify', amount: 14.99, billingCycle: 'monthly', status: 'active' }],
        };
      }
      if (url.endsWith('/assistant/sessions/default/messages')) {
        return { ok: false, status: 404, json: async () => ({ message: 'No sessions found' }) };
      }
      if (url.endsWith('/assistant/messages') && opts.method === 'POST') {
        const body = JSON.parse(opts.body);
        return {
          ok: true,
          status: 201,
          json: async () => ({
            userMessage: { id: 'm_u', sessionId: 's_1', role: 'user', content: body.message, timestamp: '2026-12-14T00:00:00Z' },
            assistantMessage: { id: 'm_a', sessionId: 's_1', role: 'assistant', content: 'Live AI reply', highlights: [], timestamp: '2026-12-14T00:00:01Z' },
          }),
        };
      }
      return {
        ok: false,
        status: 500,
        json: async () => ({ message: 'Unexpected server error' }),
      };
    });
    vi.stubGlobal('fetch', fetchMock);

    const {
      USE_MOCKS: liveUseMocks,
      settingsApi: liveSettingsApi,
      transactionsApi: liveTransactionsApi,
      planningApi: livePlanningApi,
      subscriptionsApi: liveSubscriptionsApi,
      assistantApi: liveAssistantApi,
    } = await import('../services/apiClient');

    expect(liveUseMocks).toBe(false);

    const loaded = await liveSettingsApi.getSettings();
    expect(loaded.profile.name).toBe('Backend User');
    expect(loaded.settings.currency).toBe('INR');

    const updatedProfile = await liveSettingsApi.updateProfile({
      name: 'Updated Name',
      email: 'ignored@finwise.ai',
      monthlyIncomeTarget: 8500,
    });
    expect(updatedProfile.name).toBe('Updated Name');
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/users\/me$/),
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({ name: 'Updated Name', monthlyIncomeTarget: 8500 }),
      })
    );

    const csvRes = await liveTransactionsApi.importCsv([
      { date: '2026-12-10', merchant: 'Test Cafe', category: 'Dining', type: 'expense', amount: 15.5, notes: 'Tea' },
    ]);
    expect(csvRes.count).toBe(1);
    expect(csvRes.items[0].id).toBe('tx_live_1');

    const overview = await livePlanningApi.getOverview();
    expect(overview.budgets[0].id).toBe('bud_live');
    expect(overview.debts[0].id).toBe('dbt_live');
    expect(overview.goals[0].id).toBe('gol_live');

    const boostedGoal = await livePlanningApi.contributeGoal('gol_live', 100, overview.goals[0]);
    expect(boostedGoal.currentAmount).toBe(1100);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/goals\/gol_live$/),
      expect.objectContaining({ method: 'PUT' })
    );

    const paidDebt = await livePlanningApi.payDebt('dbt_live', 150, overview.debts[0]);
    expect(paidDebt.balance).toBe(250);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/debts\/dbt_live$/),
      expect.objectContaining({ method: 'PUT' })
    );

    const subs = await liveSubscriptionsApi.list();
    expect(subs[0].id).toBe('sub_live');
    const updatedSub = await liveSubscriptionsApi.updateStatus('sub_live', 'cancelled', subs[0]);
    expect(updatedSub.status).toBe('cancelled');
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/subscriptions\/sub_live$/),
      expect.objectContaining({ method: 'PUT' })
    );

    const refreshed = await liveSubscriptionsApi.refreshAnalysis();
    expect(refreshed.subscriptions).toHaveLength(1);

    const initialMessages = await liveAssistantApi.getMessages('default');
    expect(initialMessages).toEqual([]);
    const sent = await liveAssistantApi.sendMessage('Check my subscriptions');
    expect(sent.assistantMessage.content).toBe('Live AI reply');

    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.resetModules();
  });
});

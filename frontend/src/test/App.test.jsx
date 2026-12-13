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
});

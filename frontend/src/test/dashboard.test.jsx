import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import { planningApi, subscriptionsApi, transactionsApi } from '../services/apiClient';

function renderDashboardRoute() {
  localStorage.setItem('finwise_token', 'mock-token');
  localStorage.setItem(
    'finwise_user',
    JSON.stringify({ id: 'usr_101', name: 'Aarav Sharma', email: 'aarav@finwise.ai' })
  );

  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/dashboard']}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>
  );
}

describe('Dashboard loading & error handling', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows a loading indicator while fetching and hides empty states until loaded', async () => {
    let resolveTransactions;
    vi.spyOn(transactionsApi, 'list').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveTransactions = () =>
            resolve([
              {
                id: 'tx_dash_1',
                date: '2026-12-01',
                merchant: 'TechCorp Payroll',
                category: 'Salary',
                type: 'income',
                amount: 5400,
              },
            ]);
        })
    );

    renderDashboardRoute();

    expect(screen.getByText(/Loading your FinWise AI overview\.\.\./i)).toBeInTheDocument();
    expect(screen.queryByText(/No upcoming subscription renewals tracked yet\./i)).not.toBeInTheDocument();
    expect(screen.queryByText(/No recent transactions recorded yet\./i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Monthly Income/i)).not.toBeInTheDocument();

    resolveTransactions();

    await waitFor(() => {
      expect(screen.getByText(/Monthly Income/i)).toBeInTheDocument();
    });
    expect(screen.getByText('TechCorp Payroll')).toBeInTheDocument();
    expect(screen.queryByText(/Loading your FinWise AI overview\.\.\./i)).not.toBeInTheDocument();
  });

  it('shows a clear error message when fetching fails, hides empty states, and retries cleanly', async () => {
    const user = userEvent.setup();
    const overviewSpy = vi
      .spyOn(planningApi, 'getOverview')
      .mockRejectedValueOnce(new Error('Overview endpoint unavailable'))
      .mockResolvedValueOnce({
        cashflow: [
          { month: 'Nov', income: 5000, expenses: 3000 },
          { month: 'Dec', income: 6250, expenses: 2122.92 },
        ],
        budgets: [],
        debts: [],
        goals: [],
      });

    renderDashboardRoute();

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        /Could not load your FinWise AI overview: Overview endpoint unavailable/i
      );
    });
    expect(screen.queryByText(/No upcoming subscription renewals tracked yet\./i)).not.toBeInTheDocument();
    expect(screen.queryByText(/No recent transactions recorded yet\./i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Monthly Income/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Retry/i }));

    await waitFor(() => {
      expect(screen.getByText(/Monthly Income/i)).toBeInTheDocument();
    });
    expect(overviewSpy).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText(/AI Subscription Alert/i)).toBeInTheDocument();
  });

  it('shows empty-state messages only when loaded with zero items', async () => {
    vi.spyOn(transactionsApi, 'list').mockResolvedValue([]);
    vi.spyOn(subscriptionsApi, 'list').mockResolvedValue([]);
    vi.spyOn(planningApi, 'getOverview').mockResolvedValue({
      cashflow: [],
      budgets: [],
      debts: [],
      goals: [],
    });

    renderDashboardRoute();

    await waitFor(() => {
      expect(screen.getByText(/Monthly Income/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/No upcoming subscription renewals tracked yet\./i)).toBeInTheDocument();
    expect(screen.getByText(/No recent transactions recorded yet\./i)).toBeInTheDocument();
    expect(
      screen.getByText(/No expenses recorded yet\. Add an expense transaction to see your category breakdown\./i)
    ).toBeInTheDocument();
    expect(screen.getByText(/No cashflow history yet\./i)).toBeInTheDocument();
  });

  it('shows zero-expense breakdown state when only income transactions exist', async () => {
    localStorage.setItem('finwise_token', 'mock-token');
    localStorage.setItem(
      'finwise_user',
      JSON.stringify({
        id: 'usr_101',
        name: 'Aarav Sharma',
        email: 'aarav@finwise.ai',
        settings: { currency: 'INR' },
      })
    );
    vi.spyOn(transactionsApi, 'list').mockResolvedValue([
      {
        id: 'tx_inc_only',
        date: '2026-12-01',
        merchant: 'Salary Deposit',
        category: 'Salary',
        type: 'income',
        amount: 5000,
      },
    ]);
    vi.spyOn(subscriptionsApi, 'list').mockResolvedValue([]);
    vi.spyOn(planningApi, 'getOverview').mockResolvedValue({
      cashflow: [],
      budgets: [],
      debts: [],
      goals: [],
    });

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/dashboard']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/Monthly Income/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Across 0 active categories/i)).toBeInTheDocument();
    expect(
      screen.getByText(/No expenses recorded yet\. Add an expense transaction to see your category breakdown\./i)
    ).toBeInTheDocument();
    expect(screen.getAllByText('₹0.00').length).toBeGreaterThanOrEqual(2);
  });

  it('derives 6-month cashflow totals from transactions when overview cashflow is empty', async () => {
    vi.spyOn(transactionsApi, 'list').mockResolvedValue([
      {
        id: 'tx_nov',
        date: '2026-11-15',
        merchant: 'Nov Payroll',
        category: 'Salary',
        type: 'income',
        amount: 5000,
      },
      {
        id: 'tx_dec_inc',
        date: '2026-12-01',
        merchant: 'Dec Payroll',
        category: 'Salary',
        type: 'income',
        amount: 5500,
      },
      {
        id: 'tx_dec_exp',
        date: '2026-12-05',
        merchant: 'Rent',
        category: 'Housing',
        type: 'expense',
        amount: 1600,
      },
    ]);
    vi.spyOn(subscriptionsApi, 'list').mockResolvedValue([]);
    vi.spyOn(planningApi, 'getOverview').mockResolvedValue({
      cashflow: [],
      budgets: [],
      debts: [],
      goals: [],
    });

    renderDashboardRoute();

    await waitFor(() => {
      expect(screen.getByText(/Monthly Income/i)).toBeInTheDocument();
    });
    expect(screen.getByText('Nov')).toBeInTheDocument();
    expect(screen.getByText('Dec')).toBeInTheDocument();
    expect(screen.getByText(/\+10%/i)).toBeInTheDocument();
  });
});

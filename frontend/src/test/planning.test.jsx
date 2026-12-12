import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import { planningApi } from '../services/apiClient';

function renderPlanningRoute() {
  localStorage.setItem('finwise_token', 'mock-token');
  localStorage.setItem(
    'finwise_user',
    JSON.stringify({ id: 'usr_101', name: 'Aarav Sharma', email: 'aarav@finwise.ai' })
  );

  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/planning']}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>
  );
}

describe('Planning page loading & error handling', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows a loading indicator while fetching and hides empty states until loaded', async () => {
    let resolveOverview;
    vi.spyOn(planningApi, 'getOverview').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveOverview = () =>
            resolve({
              cashflow: [],
              budgets: [
                { id: 'bud_1', category: 'Groceries', limit: 550, spent: 390 },
              ],
              debts: [
                {
                  id: 'dbt_1',
                  name: 'Sapphire Rewards Card',
                  lender: 'Chase',
                  balance: 1480,
                  originalAmount: 3200,
                  apr: 19.99,
                  minimumPayment: 65,
                  dueDate: '2026-12-16',
                },
              ],
              goals: [
                {
                  id: 'gol_1',
                  name: '6-Month Emergency Fund',
                  targetAmount: 15000,
                  currentAmount: 10850,
                  targetDate: '2027-06-30',
                },
              ],
            });
        })
    );

    renderPlanningRoute();

    expect(screen.getByText(/Loading your budgets, debts, and goals\.\.\./i)).toBeInTheDocument();
    expect(screen.queryByText(/No monthly budgets configured yet\./i)).not.toBeInTheDocument();
    expect(screen.queryByText(/No financial goals tracked yet\./i)).not.toBeInTheDocument();
    expect(screen.queryByText(/No debts tracked yet\./i)).not.toBeInTheDocument();

    resolveOverview();

    await waitFor(() => {
      expect(screen.getByText('Groceries')).toBeInTheDocument();
    });
    expect(screen.getByText('6-Month Emergency Fund')).toBeInTheDocument();
    expect(screen.getAllByText('Sapphire Rewards Card').length).toBeGreaterThan(0);
    expect(screen.queryByText(/Loading your budgets, debts, and goals\.\.\./i)).not.toBeInTheDocument();
  });

  it('shows a clear error message when fetching fails, hides empty states, and retries cleanly', async () => {
    const user = userEvent.setup();
    const overviewSpy = vi
      .spyOn(planningApi, 'getOverview')
      .mockRejectedValueOnce(new Error('Planning service down'))
      .mockResolvedValueOnce({
        cashflow: [],
        budgets: [{ id: 'bud_2', category: 'Dining', limit: 300, spent: 150 }],
        debts: [],
        goals: [],
      });

    renderPlanningRoute();

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        /Could not load planning overview: Planning service down/i
      );
    });
    expect(screen.queryByText(/No monthly budgets configured yet\./i)).not.toBeInTheDocument();
    expect(screen.queryByText(/No financial goals tracked yet\./i)).not.toBeInTheDocument();
    expect(screen.queryByText(/No debts tracked yet\./i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Retry/i }));

    await waitFor(() => {
      expect(screen.getByText('Dining')).toBeInTheDocument();
    });
    expect(overviewSpy).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText(/No financial goals tracked yet\./i)).toBeInTheDocument();
    expect(screen.getByText(/No debts tracked yet\./i)).toBeInTheDocument();
  });

  it('handles createBudget errors, preserves inputs, and prevents duplicate submissions', async () => {
    const user = userEvent.setup();
    let resolveCreate;
    const createSpy = vi
      .spyOn(planningApi, 'createBudget')
      .mockRejectedValueOnce(new Error('Budget limit rejected'))
      .mockImplementationOnce(
        (payload) =>
          new Promise((resolve) => {
            resolveCreate = () =>
              resolve({
                id: 'bud_new',
                spent: 0,
                period: 'December 2026',
                ...payload,
              });
          })
      );

    renderPlanningRoute();

    await waitFor(() => {
      expect(screen.getByText('Groceries')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /New Budget/i }));
    await user.type(screen.getByLabelText(/^Category$/i), 'Travel');
    await user.type(screen.getByLabelText(/Monthly Limit \(\$\)/i), '400');
    await user.click(screen.getByRole('button', { name: /Save Budget/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Budget limit rejected/i);
    });
    expect(screen.getByLabelText(/^Category$/i)).toHaveValue('Travel');
    expect(screen.getByLabelText(/Monthly Limit \(\$\)/i)).toHaveValue(400);

    await user.click(screen.getByRole('button', { name: /Save Budget/i }));
    const savingBtn = screen.getByRole('button', { name: /Saving\.\.\./i });
    expect(savingBtn).toBeDisabled();
    await user.click(savingBtn);
    expect(createSpy).toHaveBeenCalledTimes(2);

    resolveCreate();

    await waitFor(() => {
      expect(screen.getByText('Travel')).toBeInTheDocument();
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('handles goal contribution errors and prevents duplicate boost requests while running', async () => {
    const user = userEvent.setup();
    let resolveBoost;
    const boostSpy = vi
      .spyOn(planningApi, 'contributeGoal')
      .mockRejectedValueOnce(new Error('Contribution failed'))
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveBoost = () =>
              resolve({
                id: 'gol_01',
                name: '6-Month Emergency Fund',
                targetAmount: 15000,
                currentAmount: 10950,
                targetDate: '2027-06-30',
                monthlyContribution: 450,
              });
          })
      );

    renderPlanningRoute();

    await waitFor(() => {
      expect(screen.getByText('6-Month Emergency Fund')).toBeInTheDocument();
    });

    const boostBtn = screen.getByRole('button', {
      name: /Boost 6-Month Emergency Fund by \$100/i,
    });
    await user.click(boostBtn);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        /Could not update goal contribution: Contribution failed/i
      );
    });

    await user.click(boostBtn);
    expect(boostBtn).toBeDisabled();
    await user.click(boostBtn);
    expect(boostSpy).toHaveBeenCalledTimes(2);

    resolveBoost();

    await waitFor(() => {
      expect(screen.getByText(/\$10,950 \/ \$15,000/i)).toBeInTheDocument();
    });
  });
});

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

  it('creates a new goal with validation, success feedback, and duplicate-submit protection', async () => {
    const user = userEvent.setup();
    let resolveGoal;
    const createGoalSpy = vi
      .spyOn(planningApi, 'createGoal')
      .mockImplementationOnce(
        (payload) =>
          new Promise((resolve) => {
            resolveGoal = () =>
              resolve({
                id: 'gol_new',
                ...payload,
              });
          })
      );

    renderPlanningRoute();

    await waitFor(() => {
      expect(screen.getByText('6-Month Emergency Fund')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /New Goal/i }));
    await user.click(screen.getByRole('button', { name: /Save Goal/i }));
    expect(screen.getByText(/Goal name must be at least 2 characters\./i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Goal Name/i), 'New Laptop');
    await user.type(screen.getByLabelText(/Target Amount \(\$\)/i), '2000');
    await user.type(screen.getByLabelText(/Current Saved \(\$\)/i), '500');
    await user.type(screen.getByLabelText(/Target Date/i), '2027-08-01');
    await user.click(screen.getByRole('button', { name: /Save Goal/i }));

    const savingBtn = screen.getByRole('button', { name: /Saving Goal\.\.\./i });
    expect(savingBtn).toBeDisabled();
    await user.click(savingBtn);
    expect(createGoalSpy).toHaveBeenCalledTimes(1);

    resolveGoal();

    await waitFor(() => {
      expect(screen.getByText('New Laptop')).toBeInTheDocument();
    });
    expect(screen.getByText(/Goal "New Laptop" created\./i)).toBeInTheDocument();
  });

  it('adds a new debt and logs a debt payment in Mock Mode', async () => {
    const user = userEvent.setup();
    let resolveDebt;
    const createDebtSpy = vi
      .spyOn(planningApi, 'createDebt')
      .mockImplementationOnce(
        (payload) =>
          new Promise((resolve) => {
            resolveDebt = () =>
              resolve({
                id: 'dbt_new',
                ...payload,
              });
          })
      );

    renderPlanningRoute();

    await waitFor(() => {
      expect(screen.getAllByText('Sapphire Rewards Card').length).toBeGreaterThan(0);
    });

    // Add a new debt
    await user.click(screen.getByRole('button', { name: /New Debt/i }));
    await user.click(screen.getByRole('button', { name: /Save Debt/i }));
    expect(screen.getByText(/Debt name must be at least 2 characters\./i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Debt Name/i), 'Auto Loan');
    await user.type(screen.getByLabelText(/Lender/i), 'Ally Bank');
    await user.type(screen.getByLabelText(/Current Balance \(\$\)/i), '3500');
    await user.type(screen.getByLabelText(/APR \(%\)/i), '6.5');
    await user.type(screen.getByLabelText(/Min Payment \(\$\)/i), '120');
    await user.click(screen.getByRole('button', { name: /Save Debt/i }));

    const savingDebtBtn = screen.getByRole('button', { name: /Saving Debt\.\.\./i });
    expect(savingDebtBtn).toBeDisabled();
    await user.click(savingDebtBtn);
    expect(createDebtSpy).toHaveBeenCalledTimes(1);

    resolveDebt();

    await waitFor(() => {
      expect(screen.getByText('Auto Loan')).toBeInTheDocument();
    });
    expect(screen.getByText(/Debt "Auto Loan" added\./i)).toBeInTheDocument();

    // Log a payment on Sapphire Rewards Card ($1,480 -> $1,000)
    await user.click(screen.getByRole('button', { name: /Log payment for Sapphire Rewards Card/i }));
    const payInput = screen.getByLabelText(/Payment Amount \(\$\)/i);
    await user.clear(payInput);
    await user.type(payInput, '2000');
    await user.click(screen.getByRole('button', { name: /Record Payment/i }));
    expect(screen.getByText(/Payment cannot exceed the remaining balance/i)).toBeInTheDocument();

    await user.clear(payInput);
    await user.type(payInput, '480');
    await user.click(screen.getByRole('button', { name: /Record Payment/i }));

    await waitFor(() => {
      expect(screen.getByText(/Logged \$480\.00 payment toward "Sapphire Rewards Card"\./i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Remaining: \$1,000/i)).toBeInTheDocument();
  });

  it('displays budget remaining amounts, supports custom goal contributions with validation, and handles zero-target goals safely', async () => {
    const user = userEvent.setup();
    renderPlanningRoute();

    await waitFor(() => {
      expect(screen.getByText('Groceries')).toBeInTheDocument();
    });

    // Groceries budget: Limit $550, Spent $390 -> Remaining $160.00
    expect(screen.getByText(/Remaining: \$160\.00/i)).toBeInTheDocument();

    // Contribute custom amount to 6-Month Emergency Fund ($10,850 / $15,000)
    await user.click(screen.getByRole('button', { name: /Contribute to 6-Month Emergency Fund/i }));
    const contribInput = screen.getByLabelText(/Contribution Amount \(\$\)/i);

    await user.clear(contribInput);
    await user.type(contribInput, '0');
    await user.click(screen.getByRole('button', { name: /Add Contribution/i }));
    expect(screen.getByText(/Contribution amount must be greater than 0\./i)).toBeInTheDocument();

    await user.clear(contribInput);
    await user.type(contribInput, '5000');
    await user.click(screen.getByRole('button', { name: /Add Contribution/i }));
    expect(screen.getByText(/Contribution cannot exceed the remaining target/i)).toBeInTheDocument();

    await user.clear(contribInput);
    await user.type(contribInput, '1000');
    await user.click(screen.getByRole('button', { name: /Add Contribution/i }));

    await waitFor(() => {
      expect(screen.getByText(/\$11,850 \/ \$15,000/i)).toBeInTheDocument();
    });
  });
});

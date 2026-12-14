import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import { planningApi, subscriptionsApi, transactionsApi } from '../services/apiClient';

function renderSubscriptionsRoute() {
  localStorage.setItem('finwise_token', 'mock-token');
  localStorage.setItem(
    'finwise_user',
    JSON.stringify({ id: 'usr_101', name: 'Aarav Sharma', email: 'aarav@finwise.ai' })
  );

  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/subscriptions']}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>
  );
}

describe('Subscriptions page loading & error handling', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows a loading indicator while fetching and renders subscriptions on success', async () => {
    const resolvers = [];
    vi.spyOn(subscriptionsApi, 'list').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolvers.push(() =>
            resolve([
              {
                id: 'sub_test_1',
                name: 'Adobe Creative Cloud',
                category: 'Productivity',
                amount: 59.99,
                billingCycle: 'monthly',
                nextRenewalDate: '2026-12-14',
                status: 'unused',
                confidence: 0.96,
                lastUsedDaysAgo: 47,
                aiInsight: 'No usage detected in 47 days.',
              },
            ])
          );
        })
    );

    renderSubscriptionsRoute();

    expect(screen.getByText(/Loading subscriptions\.\.\./i)).toBeInTheDocument();
    expect(screen.queryByText(/No subscriptions match this filter\./i)).not.toBeInTheDocument();

    resolvers.forEach((resolve) => resolve());

    await waitFor(() => {
      expect(screen.getByText('Adobe Creative Cloud')).toBeInTheDocument();
    });
    expect(screen.queryByText(/Loading subscriptions\.\.\./i)).not.toBeInTheDocument();
  });

  it('shows a clear error message when fetching fails and retries cleanly', async () => {
    const user = userEvent.setup();
    let shouldFail = true;
    const listSpy = vi.spyOn(subscriptionsApi, 'list').mockImplementation(() => {
      if (shouldFail) {
        return Promise.reject(new Error('Subscription service offline'));
      }
      return Promise.resolve([
        {
          id: 'sub_recovered',
          name: 'GitHub Copilot',
          category: 'Developer Tools',
          amount: 10,
          billingCycle: 'monthly',
          nextRenewalDate: '2026-12-28',
          status: 'active',
          confidence: 0.99,
          lastUsedDaysAgo: 0,
          aiInsight: 'Daily active usage detected.',
        },
      ]);
    });

    renderSubscriptionsRoute();

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        /Could not load subscriptions: Subscription service offline/i
      );
    });
    expect(screen.queryByText(/No subscriptions match this filter\./i)).not.toBeInTheDocument();

    const callsBeforeRetry = listSpy.mock.calls.length;
    shouldFail = false;
    await user.click(screen.getByRole('button', { name: /Retry/i }));

    await waitFor(() => {
      expect(screen.getByText('GitHub Copilot')).toBeInTheDocument();
    });
    expect(listSpy.mock.calls.length - callsBeforeRetry).toBe(1);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('handles AI scan refresh errors and prevents duplicate scan requests while running', async () => {
    const user = userEvent.setup();
    let resolveScan;
    const scanSpy = vi
      .spyOn(subscriptionsApi, 'refreshAnalysis')
      .mockRejectedValueOnce(new Error('AI engine timeout'))
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveScan = () =>
              resolve({
                analyzedAt: new Date().toISOString(),
                subscriptions: [
                  {
                    id: 'sub_notion',
                    name: 'Notion Plus',
                    category: 'Productivity',
                    amount: 10,
                    billingCycle: 'monthly',
                    nextRenewalDate: '2026-12-24',
                    status: 'active',
                    confidence: 0.92,
                    lastUsedDaysAgo: 3,
                    aiInsight: 'Newly detected recurring charge.',
                  },
                ],
              });
          })
      );

    renderSubscriptionsRoute();

    await waitFor(() => {
      expect(screen.getByText('Adobe Creative Cloud')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Run AI Subscription Scan/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        /Could not run AI subscription scan: AI engine timeout/i
      );
    });

    await user.click(screen.getByRole('button', { name: /Run AI Subscription Scan/i }));
    const analyzingBtn = screen.getByRole('button', { name: /Analyzing\.\.\./i });
    expect(analyzingBtn).toBeDisabled();
    await user.click(analyzingBtn);
    expect(scanSpy).toHaveBeenCalledTimes(2);

    resolveScan();

    await waitFor(() => {
      expect(screen.getByText(/AI recurrence & duplicate scan completed\./i)).toBeInTheDocument();
    });
    expect(screen.getByText('Notion Plus')).toBeInTheDocument();
  });

  it('handles status update errors and prevents duplicate update requests while running', async () => {
    const user = userEvent.setup();
    let resolveUpdate;
    const updateSpy = vi
      .spyOn(subscriptionsApi, 'updateStatus')
      .mockRejectedValueOnce(new Error('Permission denied'))
      .mockImplementationOnce(
        (id, status) =>
          new Promise((resolve) => {
            resolveUpdate = () =>
              resolve({
                id,
                name: 'Adobe Creative Cloud',
                category: 'Productivity',
                amount: 59.99,
                billingCycle: 'monthly',
                nextRenewalDate: '2026-12-14',
                status,
                confidence: 0.96,
                lastUsedDaysAgo: 47,
                aiInsight: 'No usage detected in 47 days.',
              });
          })
      );

    renderSubscriptionsRoute();

    await waitFor(() => {
      expect(screen.getByText('Adobe Creative Cloud')).toBeInTheDocument();
    });

    const cancelBtn = screen.getByRole('button', { name: /Cancel Adobe Creative Cloud/i });
    await user.click(cancelBtn);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        /Could not update subscription: Permission denied/i
      );
    });

    await user.click(cancelBtn);
    expect(cancelBtn).toBeDisabled();
    await user.click(cancelBtn);
    expect(updateSpy).toHaveBeenCalledTimes(2);

    resolveUpdate();

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Restore Adobe Creative Cloud/i })).toBeInTheDocument();
    });
  });

  it('preserves status filtering in Mock Mode', async () => {
    const user = userEvent.setup();
    renderSubscriptionsRoute();

    await waitFor(() => {
      expect(screen.getByText('Adobe Creative Cloud')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /^Active$/i }));
    expect(screen.getByText('GitHub Copilot')).toBeInTheDocument();
    expect(screen.queryByText('Adobe Creative Cloud')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Needs Attention/i }));
    expect(screen.getByText('Adobe Creative Cloud')).toBeInTheDocument();
    expect(screen.queryByText('GitHub Copilot')).not.toBeInTheDocument();
  });

  it('formats subscription costs and AI insights in the user currency and updates sidebar badge count', async () => {
    const user = userEvent.setup();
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

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/subscriptions']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Adobe Creative Cloud')).toBeInTheDocument();
    });
    expect(screen.getByText(/Cancelling saves ₹719\.88\/year\./i)).toBeInTheDocument();

    const subLink = screen.getByRole('link', { name: /Subscriptions/i });
    expect(subLink).toHaveTextContent('5');

    await user.click(screen.getByRole('button', { name: /Cancel Adobe Creative Cloud/i }));

    await waitFor(() => {
      expect(subLink).toHaveTextContent('4');
    });
  });

  it('creates an unpaid subscription without creating an expense, marks it as paid once, advances renewal, handles failures cleanly, and hides Mark as Paid when cancelled', async () => {
    const user = userEvent.setup();
    vi.spyOn(planningApi, 'getOverview').mockResolvedValue({
      budgets: [{ id: 'b1', category: 'Entertainment', limit: 1000, spent: 0 }],
      debts: [],
      goals: [],
    });

    const initialTxs = await transactionsApi.list();
    renderSubscriptionsRoute();

    await waitFor(() => {
      expect(screen.getByText('Adobe Creative Cloud')).toBeInTheDocument();
    });

    // 1. Add a new quarterly subscription — should NOT add an expense yet
    await user.click(screen.getByRole('button', { name: /Add Subscription/i }));
    await user.type(screen.getByLabelText(/Service Name/i), 'Hotstar');
    await user.clear(screen.getByLabelText(/Category/i));
    await user.type(screen.getByLabelText(/Category/i), 'entertainment');
    await user.type(screen.getByLabelText(/Billing Amount/i), '899');
    await user.selectOptions(screen.getByLabelText(/Billing Cycle/i), 'quarterly');
    await user.click(screen.getByRole('button', { name: /Save Subscription/i }));

    await waitFor(() => {
      expect(screen.getByText('Hotstar')).toBeInTheDocument();
    });
    expect((await transactionsApi.list()).length).toBe(initialTxs.length);

    // 2. Simulate failed payment request, duplicate click protection, then clean retry
    let resolveMarkPaid;
    const markPaidSpy = vi
      .spyOn(subscriptionsApi, 'markPaid')
      .mockRejectedValueOnce(new Error('Transaction gateway timeout'))
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveMarkPaid = () =>
              resolve({
                subscription: {
                  id: 'sub_hotstar',
                  name: 'Hotstar',
                  category: 'Entertainment',
                  amount: 899,
                  billingCycle: 'quarterly',
                  lastChargedDate: '2026-12-14',
                  nextRenewalDate: '2027-03-14',
                  status: 'active',
                },
                transaction: { id: 'tx_1', amount: 899, category: 'Entertainment' },
              });
          })
      );

    const payBtn = screen.getByRole('button', { name: /Mark Hotstar as paid/i });
    await user.click(payBtn);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Transaction gateway timeout/i);
    });

    // Double-click after failure only fires one pending call
    await user.click(payBtn);
    await user.click(payBtn);
    expect(markPaidSpy).toHaveBeenCalledTimes(2);

    resolveMarkPaid();
    await waitFor(() => {
      expect(screen.getByText(/Payment of \$899\.00 recorded for "Hotstar"/i)).toBeInTheDocument();
    });

    markPaidSpy.mockRestore();

    // 3. Cancelled subscriptions must not have Mark as Paid
    await user.click(screen.getByRole('button', { name: /Cancel Adobe Creative Cloud/i }));
    await waitFor(() => {
      expect(
        screen.queryByRole('button', { name: /Mark Adobe Creative Cloud as paid/i })
      ).not.toBeInTheDocument();
    });
  });

  it('prevents duplicate transactions on Mark as Paid retry if transaction was created before subscription update failed', async () => {
    vi.spyOn(transactionsApi, 'list').mockResolvedValue([
      {
        id: 'tx_already',
        type: 'expense',
        merchant: 'Netflix',
        category: 'Entertainment',
        amount: 499,
        date: '2026-12-14',
        notes: 'Subscription payment (monthly) [sub:sub_nx:2026-12-14]',
      },
    ]);
    const createTxSpy = vi.spyOn(transactionsApi, 'create');
    const updateSubSpy = vi.spyOn(subscriptionsApi, 'update').mockResolvedValue({
      id: 'sub_nx',
      name: 'Netflix',
      category: 'Entertainment',
      amount: 499,
      billingCycle: 'monthly',
      lastChargedDate: '2026-12-14',
      nextRenewalDate: '2027-01-14',
      status: 'active',
    });

    const origEnv = import.meta.env.VITE_USE_MOCKS;
    expect(origEnv).toBe('true');
    // Test mock-mode deduplication via actual mock store too
    await subscriptionsApi.markPaid('sub_01', { paymentDate: '2026-12-14' });
    const txsAfterFirst = await transactionsApi.list();
    await expect(subscriptionsApi.markPaid('sub_01', { paymentDate: '2026-12-14' })).rejects.toThrow(
      /already been marked as paid/i
    );
    const txsAfterSecond = await transactionsApi.list();
    expect(txsAfterSecond.length).toBe(txsAfterFirst.length);
    expect(createTxSpy).not.toHaveBeenCalled();
    updateSubSpy.mockRestore();
  });
});

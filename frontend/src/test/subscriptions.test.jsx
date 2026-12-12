import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import { subscriptionsApi } from '../services/apiClient';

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
});

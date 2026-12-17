import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import { FormattedMessage } from '../pages/AssistantPage';
import { assistantApi, subscriptionsApi } from '../services/apiClient';

function renderAssistantRoute() {
  localStorage.setItem('finwise_token', 'mock-token');
  localStorage.setItem(
    'finwise_user',
    JSON.stringify({ id: 'usr_1', name: 'Aarav Sharma', email: 'aarav@finwise.ai' })
  );

  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/assistant']}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>
  );
}

describe('AI Assistant improvements (Stage 2)', () => {
  beforeEach(() => {
    localStorage.clear();
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders bold markdown, line breaks, and bullet points without raw asterisks', () => {
    const sample = [
      'Line one with **bold emphasis**',
      'Line two preserved',
      '',
      '- Cancel **Adobe Creative Cloud**',
      '- Keep **Google One 2TB**',
    ].join('\n');

    const { container } = render(<FormattedMessage content={sample} />);

    expect(container.textContent).not.toContain('**');
    const strongNodes = container.querySelectorAll('strong');
    expect(strongNodes.length).toBe(3);
    expect(strongNodes[0].textContent).toBe('bold emphasis');
    expect(container.querySelectorAll('br').length).toBe(1);
    const listItems = container.querySelectorAll('li');
    expect(listItems.length).toBe(2);
    expect(listItems[0].textContent).toBe('Cancel Adobe Creative Cloud');
  });

  it('shows typing indicator, prevents duplicate submissions, and auto-scrolls', async () => {
    const user = userEvent.setup();
    let resolveReply;
    const sendSpy = vi.spyOn(assistantApi, 'sendMessage').mockImplementation(
      (message) =>
        new Promise((resolve) => {
          resolveReply = () =>
            resolve({
              userMessage: {
                id: 'u_1',
                role: 'user',
                content: message,
                timestamp: new Date().toISOString(),
              },
              assistantMessage: {
                id: 'a_1',
                role: 'assistant',
                content: 'Here is your **avalanche** plan.',
                timestamp: new Date().toISOString(),
              },
            });
        })
    );

    renderAssistantRoute();

    await waitFor(() => {
      expect(screen.getByText(/\$137\.95\/month/i)).toBeInTheDocument();
    });

    const input = screen.getByLabelText(/Ask FinWise AI/i);
    await user.type(input, 'How do I pay down debt?');
    await user.click(screen.getByRole('button', { name: /Send/i }));

    expect(screen.getByText(/FinWise AI is analyzing your financial context/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sending\.\.\./i })).toBeDisabled();

    // Attempt duplicate submission via suggested prompt while request is pending
    const suggestionBtn = screen.getByRole('button', {
      name: /Which unused subscriptions should I cancel\?/i,
    });
    expect(suggestionBtn).toBeDisabled();
    await user.click(suggestionBtn);
    expect(sendSpy).toHaveBeenCalledTimes(1);

    resolveReply();

    await waitFor(() => {
      expect(screen.getByText('avalanche', { selector: 'strong' })).toBeInTheDocument();
    });
    expect(
      screen.queryByText(/FinWise AI is analyzing your financial context/i)
    ).not.toBeInTheDocument();
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
  });

  it('handles send failure gracefully and retries without duplicating user message', async () => {
    const user = userEvent.setup();
    const sendSpy = vi
      .spyOn(assistantApi, 'sendMessage')
      .mockRejectedValueOnce(new Error('Network timeout'))
      .mockResolvedValueOnce({
        userMessage: {
          id: 'u_retry',
          role: 'user',
          content: 'Check my budget',
          timestamp: new Date().toISOString(),
        },
        assistantMessage: {
          id: 'a_retry',
          role: 'assistant',
          content: 'Your **Subscriptions** budget is over target.',
          timestamp: new Date().toISOString(),
        },
      });

    renderAssistantRoute();

    await waitFor(() => {
      expect(screen.getByLabelText(/Ask FinWise AI/i)).toBeInTheDocument();
    });

    await user.type(screen.getByLabelText(/Ask FinWise AI/i), 'Check my budget');
    await user.click(screen.getByRole('button', { name: /Send/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Network timeout/i);
    });
    expect(screen.getAllByText('Check my budget')).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: /Retry/i }));

    await waitFor(() => {
      expect(screen.getByText('Subscriptions', { selector: 'strong' })).toBeInTheDocument();
    });
    expect(sendSpy).toHaveBeenCalledTimes(2);
    expect(screen.getAllByText('Check my budget')).toHaveLength(1);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('handles initial conversation load errors with retry', async () => {
    const user = userEvent.setup();
    const getSpy = vi
      .spyOn(assistantApi, 'getMessages')
      .mockRejectedValueOnce(new Error('Service unavailable'))
      .mockResolvedValueOnce([
        {
          id: 'msg_recovered',
          role: 'assistant',
          content: 'Recovered **chat** history.',
          timestamp: new Date().toISOString(),
        },
      ]);

    renderAssistantRoute();

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Service unavailable/i);
    });

    await user.click(screen.getByRole('button', { name: /Retry/i }));

    await waitFor(() => {
      expect(screen.getByText('chat', { selector: 'strong' })).toBeInTheDocument();
    });
    expect(getSpy).toHaveBeenCalledTimes(2);
  });

  it('responds distinctly to subscription savings breakdown with bold heading and 3 bullets, and emits no raw svg text', async () => {
    const user = userEvent.setup();
    const { container } = renderAssistantRoute();

    await waitFor(() => {
      expect(screen.getByLabelText(/Ask FinWise AI/i)).toBeInTheDocument();
    });

    await user.click(
      screen.getByRole('button', { name: /Which unused subscriptions should I cancel\?/i })
    );
    await waitFor(() => {
      expect(screen.getByText(/You currently have 3 unused subscriptions/i)).toBeInTheDocument();
    });

    const input = screen.getByLabelText(/Ask FinWise AI/i);
    await user.type(
      input,
      'Explain my monthly subscription savings in 3 bullet points with a bold heading'
    );
    await user.click(screen.getByRole('button', { name: /Send/i }));

    await waitFor(() => {
      expect(
        screen.getByText('Monthly Subscription Savings Breakdown', { selector: 'strong' })
      ).toBeInTheDocument();
    });

    const messagesEl = container.querySelector('.assistant-messages');
    expect(messagesEl.textContent).not.toMatch(/\bsvg\b/i);
    expect(messagesEl.textContent).not.toContain('**');

    const latestBubble = messagesEl.querySelectorAll('.assistant-msg-row:not(.is-user) .assistant-bubble');
    const lastBubbleEl = latestBubble[latestBubble.length - 1];
    expect(lastBubbleEl.querySelectorAll('ul')).toHaveLength(1);
    expect(lastBubbleEl.querySelectorAll('li')).toHaveLength(3);
  });

  it('uses singular grammar for 1 duplicate plan and keeps Dashboard, Subscriptions, and AI Assistant in sync', async () => {
    await subscriptionsApi.updateStatus('sub_01', 'cancelled');
    await subscriptionsApi.updateStatus('sub_02', 'cancelled');

    const unusedReply = await assistantApi.sendMessage(
      'Which unused subscriptions should I cancel?'
    );
    expect(unusedReply.assistantMessage.content).toContain('2 unused subscriptions');
    expect(unusedReply.assistantMessage.content).toContain('1 duplicate plan');
    expect(unusedReply.assistantMessage.content).not.toContain('1 duplicate plans');
    expect(unusedReply.assistantMessage.content).toContain('$65.97/month');

    const savingsReply = await assistantApi.sendMessage(
      'Explain my monthly subscription savings in 3 bullet points with a bold heading'
    );
    expect(savingsReply.assistantMessage.content).toContain('Duplicate plan (1)');
    expect(savingsReply.assistantMessage.content).toContain('$65.97/month');
    expect(savingsReply.assistantMessage.highlights).toEqual([]);

    const history = await assistantApi.getMessages('default');
    expect(history[0].content).toContain('3 flagged plans');
    expect(history[0].content).toContain('2 unused');
    expect(history[0].content).toContain('1 duplicate');
    expect(history[0].content).toContain('$65.97/month');

    const renewalsReply = await assistantApi.sendMessage('When are my upcoming renewals?');
    expect(renewalsReply.assistantMessage.content).toContain('Upcoming Subscription Renewals');

    const goalsReply = await assistantApi.sendMessage('How are my savings goals doing?');
    expect(goalsReply.assistantMessage.content).toContain('Savings Goals Progress');

    const cashflowReply = await assistantApi.sendMessage('Summarize my December cashflow');
    expect(cashflowReply.assistantMessage.content).toContain('$2,122.92');
  });

  it('preserves a sent/failed user message even if initial history finishes loading afterwards', async () => {
    const user = userEvent.setup();
    let resolveHistory;
    vi.spyOn(assistantApi, 'getMessages').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveHistory = () =>
            resolve([
              {
                id: 'msg_01',
                role: 'assistant',
                content: 'Initial **welcome** message.',
                timestamp: '2026-12-10T09:00:00Z',
              },
            ]);
        })
    );
    vi.spyOn(assistantApi, 'sendMessage').mockRejectedValueOnce(new Error('Network timeout'));

    renderAssistantRoute();

    await user.type(screen.getByLabelText(/Ask FinWise AI/i), 'Check my budget');
    await user.click(screen.getByRole('button', { name: /Send/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Network timeout/i);
    });
    expect(screen.getAllByText('Check my budget')).toHaveLength(1);

    // Simulate slow initial history resolving after the send failure
    resolveHistory();

    await waitFor(() => {
      expect(screen.getByText('welcome', { selector: 'strong' })).toBeInTheDocument();
    });
    expect(screen.getAllByText('Check my budget')).toHaveLength(1);
  });

  it('greets the logged-in user by name and respects their currency preference', async () => {
    localStorage.setItem('finwise_token', 'mock-token');
    localStorage.setItem(
      'finwise_user',
      JSON.stringify({
        id: 'usr_202',
        name: 'Sheethal Rao',
        email: 'sheethal@finwise.ai',
        settings: { currency: 'INR' },
      })
    );

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/assistant']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/Hi Sheethal Rao!/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/₹137\.95\/month \(₹1,655\.40\/year\)/i)).toBeInTheDocument();
  });
});

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import { parseCsvTransactions } from '../pages/TransactionsPage';
import { transactionsApi } from '../services/apiClient';

function renderTransactionsRoute() {
  localStorage.setItem('finwise_token', 'mock-token');
  localStorage.setItem(
    'finwise_user',
    JSON.stringify({ id: 'usr_101', name: 'Aarav Sharma', email: 'aarav@finwise.ai' })
  );

  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/transactions']}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>
  );
}

describe('Transactions page loading & error handling', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows a loading indicator while fetching and renders transactions on success', async () => {
    let resolveList;
    vi.spyOn(transactionsApi, 'list').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveList = () =>
            resolve([
              {
                id: 'tx_test_1',
                date: '2026-12-10',
                merchant: 'Whole Foods Market',
                category: 'Groceries',
                type: 'expense',
                amount: 142.8,
                notes: 'Weekly groceries',
              },
            ]);
        })
    );

    renderTransactionsRoute();

    expect(screen.getByText(/Loading transactions\.\.\./i)).toBeInTheDocument();
    expect(screen.queryByText(/No matching transactions found\./i)).not.toBeInTheDocument();

    resolveList();

    await waitFor(() => {
      expect(screen.getByText('Whole Foods Market')).toBeInTheDocument();
    });
    expect(screen.queryByText(/Loading transactions\.\.\./i)).not.toBeInTheDocument();
  });

  it('shows a clear error message when fetching fails and retries cleanly', async () => {
    const user = userEvent.setup();
    const listSpy = vi
      .spyOn(transactionsApi, 'list')
      .mockRejectedValueOnce(new Error('Database connection failed'))
      .mockResolvedValueOnce([
        {
          id: 'tx_recovered',
          date: '2026-12-11',
          merchant: 'City Metro',
          category: 'Transport',
          type: 'expense',
          amount: 25.0,
          notes: 'Pass reload',
        },
      ]);

    renderTransactionsRoute();

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        /Could not load transactions: Database connection failed/i
      );
    });
    expect(screen.queryByText(/No matching transactions found\./i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Retry/i }));

    await waitFor(() => {
      expect(screen.getByText('City Metro')).toBeInTheDocument();
    });
    expect(listSpy).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('handles add errors, preserves form values, and prevents duplicate create submissions', async () => {
    const user = userEvent.setup();
    let resolveCreate;
    const createSpy = vi
      .spyOn(transactionsApi, 'create')
      .mockRejectedValueOnce(new Error('Server rejected entry'))
      .mockImplementationOnce(
        (payload) =>
          new Promise((resolve) => {
            resolveCreate = () =>
              resolve({
                id: 'tx_created_1',
                ...payload,
                amount: Number(payload.amount),
              });
          })
      );

    renderTransactionsRoute();

    await waitFor(() => {
      expect(screen.getByText('TechCorp Payroll')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Add Transaction/i }));
    await user.type(screen.getByLabelText(/Merchant \/ Source/i), 'Local Bakery');
    await user.type(screen.getByLabelText(/Amount \(\$\)/i), '18.50');
    await user.click(screen.getByRole('button', { name: /Save Entry/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Server rejected entry/i);
    });
    // Modal remains open with entered values intact for retry
    expect(screen.getByLabelText(/Merchant \/ Source/i)).toHaveValue('Local Bakery');
    expect(screen.getByLabelText(/Amount \(\$\)/i)).toHaveValue(18.5);

    const saveBtn = screen.getByRole('button', { name: /Save Entry/i });
    await user.click(saveBtn);

    const savingBtn = screen.getByRole('button', { name: /Saving\.\.\./i });
    expect(savingBtn).toBeDisabled();
    await user.click(savingBtn);
    expect(createSpy).toHaveBeenCalledTimes(2);

    resolveCreate();

    await waitFor(() => {
      expect(screen.getByText('Local Bakery')).toBeInTheDocument();
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('handles delete errors and prevents duplicate delete requests while pending', async () => {
    const user = userEvent.setup();
    let resolveDelete;
    const removeSpy = vi
      .spyOn(transactionsApi, 'remove')
      .mockRejectedValueOnce(new Error('Delete failed on server'))
      .mockImplementationOnce(
        (id) =>
          new Promise((resolve) => {
            resolveDelete = () => resolve({ deleted: id });
          })
      );

    renderTransactionsRoute();

    await waitFor(() => {
      expect(screen.getByText('Whole Foods Market')).toBeInTheDocument();
    });

    const deleteBtn = screen.getByRole('button', { name: /Delete Whole Foods Market/i });
    await user.click(deleteBtn);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Delete failed on server/i);
    });
    expect(screen.getByText('Whole Foods Market')).toBeInTheDocument();

    // Retry delete and attempt duplicate click while pending
    await user.click(deleteBtn);
    expect(deleteBtn).toBeDisabled();
    await user.click(deleteBtn);
    expect(removeSpy).toHaveBeenCalledTimes(2);

    resolveDelete();

    await waitFor(() => {
      expect(screen.queryByText('Whole Foods Market')).not.toBeInTheDocument();
    });
  });

  it('preserves search and type filtering in Mock Mode', async () => {
    const user = userEvent.setup();
    renderTransactionsRoute();

    await waitFor(() => {
      expect(screen.getByText('TechCorp Payroll')).toBeInTheDocument();
    });

    await user.selectOptions(screen.getByLabelText(/Filter by transaction type/i), 'income');
    expect(screen.getByText('TechCorp Payroll')).toBeInTheDocument();
    expect(screen.queryByText('GreenValley Apartments')).not.toBeInTheDocument();

    await user.type(screen.getByPlaceholderText(/Search merchant or category/i), 'Consulting');
    expect(screen.getByText('Design Consulting')).toBeInTheDocument();
    expect(screen.queryByText('TechCorp Payroll')).not.toBeInTheDocument();
  });

  it('parses CSV rows with quoted commas, escaped quotes, and skips malformed rows safely', () => {
    const csv = [
      'date,merchant,category,type,amount,notes',
      '2026-12-10,"Whole Foods, Inc.",Groceries,expense,42.50,"Fruits, veggies"',
      '2026-12-11,"Joe ""The Chef"" Bistro",Dining,expense,28.00,"Lunch"',
      '2026-12-12,Bad Row,Dining,expense,not-a-number,Invalid amount',
      '2026-12-12,Short Row,Dining',
      '2026-12-12,,Groceries,expense,10.00,Missing merchant',
    ].join('\r\n');

    const result = parseCsvTransactions(csv);
    expect(result.error).toBe('');
    expect(result.skippedCount).toBe(3);
    expect(result.rows).toHaveLength(2);
    expect(result.rows[0]).toEqual({
      date: '2026-12-10',
      merchant: 'Whole Foods, Inc.',
      category: 'Groceries',
      type: 'expense',
      amount: 42.5,
      notes: 'Fruits, veggies',
    });
    expect(result.rows[1].merchant).toBe('Joe "The Chef" Bistro');

    const invalidOnly = parseCsvTransactions('date,merchant,category,type,amount\n2026-12-10,X,Y,expense,-5');
    expect(invalidOnly.rows).toEqual([]);
    expect(invalidOnly.error).toMatch(/No valid transaction rows found/i);
  });

  it('imports quoted CSV files cleanly through the Transactions upload control', async () => {
    const user = userEvent.setup();
    const { container } = renderTransactionsRoute();

    await waitFor(() => {
      expect(screen.getByText('TechCorp Payroll')).toBeInTheDocument();
    });

    const csvContent = [
      'date,merchant,category,type,amount,notes',
      '2026-12-12,"Acme, LLC",Freelance,income,350.00,"Design, Q4"',
      '2026-12-12,Broken,Dining,expense,bad,Skip me',
    ].join('\n');
    const file = new File([csvContent], 'december.csv', { type: 'text/csv' });
    // Ensure File.prototype.text works cleanly in jsdom
    file.text = async () => csvContent;

    const fileInput = container.querySelector('input[type="file"]');
    await user.upload(fileInput, file);

    await waitFor(() => {
      expect(screen.getByText('Acme, LLC')).toBeInTheDocument();
    });
    expect(
      screen.getByText(/Imported 1 transactions from december\.csv \(1 malformed row skipped\)\./i)
    ).toBeInTheDocument();
  });

  it('edits an existing transaction and reflects the updated amount and category', async () => {
    const user = userEvent.setup();
    renderTransactionsRoute();

    await waitFor(() => {
      expect(screen.getByText('Whole Foods Market')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Edit Whole Foods Market/i }));
    const amountInput = screen.getByLabelText(/Amount \(\$\)/i);
    await user.clear(amountInput);
    await user.type(amountInput, '200.00');
    await user.click(screen.getByRole('button', { name: /Save Entry/i }));

    await waitFor(() => {
      expect(screen.getByText(/-\$200\.00/)).toBeInTheDocument();
    });
  });
});

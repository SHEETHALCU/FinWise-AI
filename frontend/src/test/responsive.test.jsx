import fs from 'node:fs';
import path from 'node:path';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';

function renderRoute(initialRoute) {
  localStorage.setItem('finwise_token', 'mock-token');
  localStorage.setItem(
    'finwise_user',
    JSON.stringify({
      id: 'usr_101',
      name: 'Aarav Sharma',
      email: 'aarav@finwise.ai',
    })
  );

  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[initialRoute]}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>
  );
}

describe('Mobile & Tablet Responsiveness (Stage 4)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('toggles the mobile sidebar drawer open and closed on navigation', async () => {
    const user = userEvent.setup();
    const { container } = renderRoute('/dashboard');

    const sidebar = container.querySelector('.sidebar');
    const overlay = container.querySelector('.sidebar-overlay');
    expect(sidebar).not.toHaveClass('open');
    expect(overlay).not.toHaveClass('open');

    await user.click(screen.getByRole('button', { name: /Open navigation/i }));
    expect(sidebar).toHaveClass('open');
    expect(overlay).toHaveClass('open');

    await user.click(screen.getByRole('link', { name: /^Subscriptions$/i }));
    expect(sidebar).not.toHaveClass('open');

    await user.click(screen.getByRole('button', { name: /Open navigation/i }));
    expect(sidebar).toHaveClass('open');
    await user.click(screen.getByRole('button', { name: /Close navigation/i }));
    expect(sidebar).not.toHaveClass('open');
  });

  it('uses responsive grid classes without inline column overrides on Subscriptions and Transactions', async () => {
    const subView = renderRoute('/subscriptions');
    await waitFor(() => {
      expect(screen.getByText(/Active Monthly Spend/i)).toBeInTheDocument();
    });
    const subGrid = subView.container.querySelector('.kpi-grid-3');
    expect(subGrid).not.toBeNull();
    expect(subGrid.style.gridTemplateColumns).toBe('');
    subView.unmount();

    const txView = renderRoute('/transactions');
    await waitFor(() => {
      expect(screen.getByText(/Filtered Income/i)).toBeInTheDocument();
    });
    const txGrid = txView.container.querySelector('.kpi-grid-3');
    expect(txGrid).not.toBeNull();
    expect(txGrid.style.gridTemplateColumns).toBe('');
    expect(txView.container.querySelector('.filter-toolbar')).not.toBeNull();
    expect(txView.container.querySelector('.filter-controls')).not.toBeNull();
    expect(txView.container.querySelector('.filter-actions')).not.toBeNull();
  });

  it('defines tablet and mobile CSS breakpoints for grids, sidebar, modals, and toolbars', () => {
    const cssPath = path.resolve(process.cwd(), 'src/styles/global.css');
    const css = fs.readFileSync(cssPath, 'utf-8');

    expect(css).toContain('@media (max-width: 1100px)');
    expect(css).toContain('@media (max-width: 860px)');
    expect(css).toContain('@media (max-width: 600px)');
    expect(css).toContain('.kpi-grid-3');
    expect(css).toContain('overflow-y: auto');
  });
});

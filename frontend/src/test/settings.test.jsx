import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';

function renderAuthenticatedRoute(initialRoute = '/dashboard') {
  if (!localStorage.getItem('finwise_token')) {
    localStorage.setItem('finwise_token', 'mock-token');
    localStorage.setItem(
      'finwise_user',
      JSON.stringify({
        id: 'usr_101',
        name: 'Aarav Sharma',
        email: 'aarav@finwise.ai',
        monthlyIncomeTarget: 6200,
        role: 'Personal Plan',
      })
    );
  }

  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[initialRoute]}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>
  );
}

describe('Profile & Settings page (Stage 3)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('navigates to /settings from the sidebar and displays profile details', async () => {
    const user = userEvent.setup();
    renderAuthenticatedRoute('/dashboard');

    const settingsLink = screen.getByRole('link', { name: /^Settings$/i });
    await user.click(settingsLink);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Profile & Settings/i })).toBeInTheDocument();
    });
    expect(await screen.findByLabelText(/Full Name/i)).toHaveValue('Aarav Sharma');
    expect(screen.getByLabelText(/Email Address/i)).toHaveValue('aarav@finwise.ai');
  });

  it('validates and persists profile updates across page refreshes', async () => {
    const user = userEvent.setup();
    const { unmount } = renderAuthenticatedRoute('/settings');

    await waitFor(() => {
      expect(screen.getByLabelText(/Full Name/i)).toHaveValue('Aarav Sharma');
    });

    const nameInput = screen.getByLabelText(/Full Name/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'A');
    await user.click(screen.getByRole('button', { name: /Save Profile/i }));
    expect(screen.getByText(/Full name must be at least 2 characters\./i)).toBeInTheDocument();

    await user.clear(nameInput);
    await user.type(nameInput, 'Sarika Nair');
    const targetInput = screen.getByLabelText(/Monthly Income Target/i);
    await user.clear(targetInput);
    await user.type(targetInput, '7500');
    await user.click(screen.getByRole('button', { name: /Save Profile/i }));

    await waitFor(() => {
      expect(screen.getByText(/Profile updated successfully\./i)).toBeInTheDocument();
    });
    expect(screen.getAllByText('Sarika Nair').length).toBeGreaterThan(0);

    // Remount to simulate browser reload and confirm persistence
    unmount();
    renderAuthenticatedRoute('/settings');

    await waitFor(() => {
      expect(screen.getByLabelText(/Full Name/i)).toHaveValue('Sarika Nair');
    });
    expect(screen.getByLabelText(/Monthly Income Target/i)).toHaveValue(7500);
  });

  it('saves and persists currency and notification preferences', async () => {
    const user = userEvent.setup();
    const { unmount } = renderAuthenticatedRoute('/settings');

    await waitFor(() => {
      expect(screen.getByLabelText(/Display Currency/i)).toHaveValue('USD');
    });

    await user.selectOptions(screen.getByLabelText(/Display Currency/i), 'INR');
    await user.selectOptions(screen.getByLabelText(/Renewal Reminder Lead Time/i), '7');
    const digestToggle = screen.getByLabelText(/Weekly AI Financial Digest/i);
    await user.click(digestToggle);

    await user.click(screen.getByRole('button', { name: /Save Preferences/i }));

    await waitFor(() => {
      expect(screen.getByText(/Preferences saved successfully\./i)).toBeInTheDocument();
    });

    unmount();
    renderAuthenticatedRoute('/settings');

    await waitFor(() => {
      expect(screen.getByLabelText(/Display Currency/i)).toHaveValue('INR');
    });
    expect(screen.getByLabelText(/Renewal Reminder Lead Time/i)).toHaveValue('7');
    expect(screen.getByLabelText(/Weekly AI Financial Digest/i)).not.toBeChecked();
  });

  it('validates password rules, handles wrong current password, and updates password', async () => {
    const user = userEvent.setup();
    renderAuthenticatedRoute('/settings');

    const currentInput = await screen.findByLabelText(/^Current Password$/i);

    await user.type(currentInput, 'wrongpass');
    await user.type(screen.getByLabelText(/^New Password$/i), 'NewStrongPass1');
    await user.type(screen.getByLabelText(/^Confirm New Password$/i), 'Mismatch1');
    await user.click(screen.getByRole('button', { name: /Update Password/i }));

    expect(screen.getByText(/Passwords do not match\./i)).toBeInTheDocument();

    const confirmInput = screen.getByLabelText(/^Confirm New Password$/i);
    await user.clear(confirmInput);
    await user.type(confirmInput, 'NewStrongPass1');
    await user.click(screen.getByRole('button', { name: /Update Password/i }));

    await waitFor(() => {
      expect(screen.getByText(/Current password is incorrect\./i)).toBeInTheDocument();
    });

    await user.clear(currentInput);
    await user.type(currentInput, 'demo1234');
    await user.click(screen.getByRole('button', { name: /Update Password/i }));

    await waitFor(() => {
      expect(screen.getByText(/Password updated successfully\./i)).toBeInTheDocument();
    });
  });

  it('preserves sign-out functionality from Settings', async () => {
    const user = userEvent.setup();
    renderAuthenticatedRoute('/settings');

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Profile & Settings/i })).toBeInTheDocument();
    });

    const signOutButtons = screen.getAllByRole('button', { name: /Sign Out/i });
    await user.click(signOutButtons[signOutButtons.length - 1]);

    await waitFor(() => {
      expect(screen.getByText(/Welcome back/i)).toBeInTheDocument();
    });
    expect(localStorage.getItem('finwise_token')).toBeNull();
  });
});

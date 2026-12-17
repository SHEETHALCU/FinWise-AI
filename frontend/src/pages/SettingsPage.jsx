import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  RotateCcw,
  Save,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { settingsApi, USE_MOCKS } from '../services/apiClient';
import { DEFAULT_USER_SETTINGS } from '../services/mockData';
import { getCurrencySymbol } from '../utils/formatters';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const CURRENCY_OPTIONS = [
  { code: 'USD', label: 'USD ($) — US Dollar' },
  { code: 'INR', label: 'INR (₹) — Indian Rupee' },
  { code: 'EUR', label: 'EUR (€) — Euro' },
  { code: 'GBP', label: 'GBP (£) — British Pound' },
];

export default function SettingsPage() {
  const { user, currency, updateUser, logout } = useAuth();
  const currencySymbol = getCurrencySymbol(currency);
  const navigate = useNavigate();
  const mountedRef = useRef(true);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Profile form state
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    monthlyIncomeTarget: user?.monthlyIncomeTarget ?? 6200,
  });
  const [profileErrors, setProfileErrors] = useState({});
  const [profileStatus, setProfileStatus] = useState({ type: '', message: '' });
  const [savingProfile, setSavingProfile] = useState(false);

  // Preferences form state
  const [preferences, setPreferences] = useState({ ...DEFAULT_USER_SETTINGS });
  const [prefStatus, setPrefStatus] = useState({ type: '', message: '' });
  const [savingPrefs, setSavingPrefs] = useState(false);

  // Change password form state
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [showPasswords, setShowPasswords] = useState({
    current: false,
    next: false,
    confirm: false,
  });
  const [passwordErrors, setPasswordErrors] = useState({});
  const [passwordStatus, setPasswordStatus] = useState({ type: '', message: '' });
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadSettings = useCallback(() => {
    setLoading(true);
    setLoadError('');
    settingsApi
      .getSettings()
      .then(({ profile, settings }) => {
        if (!mountedRef.current) return;
        const mergedSettings = { ...DEFAULT_USER_SETTINGS, ...(settings || {}) };
        setProfileForm({
          name: profile?.name || user?.name || '',
          email: profile?.email || user?.email || '',
          monthlyIncomeTarget: profile?.monthlyIncomeTarget ?? user?.monthlyIncomeTarget ?? 6200,
        });
        setPreferences(mergedSettings);
        updateUser({
          ...(profile?.name ? { name: profile.name } : {}),
          ...(profile?.email ? { email: profile.email } : {}),
          ...(profile?.monthlyIncomeTarget !== undefined
            ? { monthlyIncomeTarget: profile.monthlyIncomeTarget }
            : {}),
          ...(profile?.role ? { role: profile.role } : {}),
          settings: mergedSettings,
        });
      })
      .catch((err) => {
        if (mountedRef.current) setLoadError(err?.message || 'Unable to load settings.');
      })
      .finally(() => {
        if (mountedRef.current) setLoading(false);
      });
  }, [updateUser]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const initials = (profileForm.name || user?.name || 'FW')
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const validateProfile = () => {
    const next = {};
    if (profileForm.name.trim().length < 2) {
      next.name = 'Full name must be at least 2 characters.';
    }
    if (!EMAIL_PATTERN.test(profileForm.email.trim())) {
      next.email = 'Enter a valid email address.';
    }
    const incomeVal = Number(profileForm.monthlyIncomeTarget);
    if (Number.isNaN(incomeVal) || incomeVal < 0) {
      next.monthlyIncomeTarget = 'Monthly income target must be 0 or greater.';
    }
    setProfileErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileStatus({ type: '', message: '' });
    if (!validateProfile()) return;

    setSavingProfile(true);
    try {
      const updated = await settingsApi.updateProfile({
        name: profileForm.name.trim(),
        email: profileForm.email.trim(),
        monthlyIncomeTarget: Number(profileForm.monthlyIncomeTarget) || 0,
      });
      updateUser(updated);
      setProfileStatus({ type: 'success', message: 'Profile updated successfully.' });
    } catch (err) {
      setProfileStatus({
        type: 'danger',
        message: err?.message || 'Unable to save profile changes.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSavePreferences = async (e) => {
    e.preventDefault();
    setPrefStatus({ type: '', message: '' });
    setSavingPrefs(true);
    try {
      const updated = await settingsApi.updatePreferences(preferences);
      setPreferences(updated);
      updateUser({ settings: updated });
      setPrefStatus({ type: 'success', message: 'Preferences saved successfully.' });
    } catch (err) {
      setPrefStatus({
        type: 'danger',
        message: err?.message || 'Unable to save preferences.',
      });
    } finally {
      setSavingPrefs(false);
    }
  };

  const validatePassword = () => {
    const next = {};
    if (!passwordForm.currentPassword) {
      next.currentPassword = 'Enter your current password.';
    }
    if (passwordForm.newPassword.length < 8) {
      next.newPassword = 'New password must be at least 8 characters.';
    } else if (passwordForm.newPassword === passwordForm.currentPassword) {
      next.newPassword = 'New password must differ from current password.';
    }
    if (passwordForm.confirmPassword !== passwordForm.newPassword) {
      next.confirmPassword = 'Passwords do not match.';
    }
    setPasswordErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPasswordStatus({ type: '', message: '' });
    if (!validatePassword()) return;

    setSavingPassword(true);
    try {
      await settingsApi.changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setPasswordErrors({});
      setPasswordStatus({ type: 'success', message: 'Password updated successfully.' });
    } catch (err) {
      setPasswordStatus({
        type: 'danger',
        message: err?.message || 'Unable to update password.',
      });
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSignOut = () => {
    logout();
    navigate('/login');
  };

  if (loading) {
    return <div className="card">Loading your profile and settings...</div>;
  }

  return (
    <>
      {loadError && (
        <div
          className="alert-banner alert-danger"
          role="alert"
          style={{ alignItems: 'center', justifyContent: 'space-between' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <AlertCircle size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={loadSettings}
            disabled={loading}
          >
            <RotateCcw size={13} aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}

      <section className="grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Profile Information</h2>
              <p className="card-subtitle">Manage your personal details and monthly target</p>
            </div>
            <User size={18} color="var(--brand-primary)" aria-hidden="true" />
          </div>

          <div className="settings-profile-header">
            <div className="settings-avatar-lg" aria-hidden="true">
              {initials}
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontWeight: 700, fontSize: 16 }}>
                {profileForm.name || user?.name || 'FinWise User'}
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)', wordBreak: 'break-word' }}>
                {profileForm.email || user?.email}
              </div>
            </div>
            <span className="badge badge-success">{user?.role || 'Personal Plan'}</span>
          </div>

          {profileStatus.message && (
            <div
              className={`alert-banner alert-${profileStatus.type}`}
              role="status"
              style={{ marginBottom: 14, padding: 11 }}
            >
              {profileStatus.type === 'success' && <CheckCircle2 size={16} aria-hidden="true" />}
              <span style={{ fontSize: 13 }}>{profileStatus.message}</span>
            </div>
          )}

          <form
            onSubmit={handleSaveProfile}
            noValidate
            style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
          >
            <div className="form-group">
              <label className="form-label" htmlFor="settings-name">
                Full Name
              </label>
              <input
                id="settings-name"
                className={`input ${profileErrors.name ? 'input-error' : ''}`}
                value={profileForm.name}
                onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                aria-invalid={Boolean(profileErrors.name)}
              />
              {profileErrors.name && <span className="field-error">{profileErrors.name}</span>}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="settings-email">
                Email Address
              </label>
              <input
                id="settings-email"
                type="email"
                className={`input ${profileErrors.email ? 'input-error' : ''}`}
                value={profileForm.email}
                onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                aria-invalid={Boolean(profileErrors.email)}
                readOnly={!USE_MOCKS}
              />
              {!USE_MOCKS && (
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Account email is read-only in live backend mode.
                </span>
              )}
              {profileErrors.email && <span className="field-error">{profileErrors.email}</span>}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="settings-income-target">
                Monthly Income Target ({currencySymbol})
              </label>
              <input
                id="settings-income-target"
                type="number"
                min="0"
                step="50"
                className={`input ${profileErrors.monthlyIncomeTarget ? 'input-error' : ''}`}
                value={profileForm.monthlyIncomeTarget}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, monthlyIncomeTarget: e.target.value })
                }
                aria-invalid={Boolean(profileErrors.monthlyIncomeTarget)}
              />
              {profileErrors.monthlyIncomeTarget && (
                <span className="field-error">{profileErrors.monthlyIncomeTarget}</span>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 4 }}>
              <button type="submit" className="btn btn-primary" disabled={savingProfile}>
                <Save size={15} aria-hidden="true" />
                <span>{savingProfile ? 'Saving Profile...' : 'Save Profile'}</span>
              </button>
            </div>
          </form>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Preferences &amp; Notifications</h2>
              <p className="card-subtitle">Currency display and AI alert preferences</p>
            </div>
            <Bell size={18} color="var(--brand-ai)" aria-hidden="true" />
          </div>

          {prefStatus.message && (
            <div
              className={`alert-banner alert-${prefStatus.type}`}
              role="status"
              style={{ marginBottom: 14, padding: 11 }}
            >
              {prefStatus.type === 'success' && <CheckCircle2 size={16} aria-hidden="true" />}
              <span style={{ fontSize: 13 }}>{prefStatus.message}</span>
            </div>
          )}

          <form
            onSubmit={handleSavePreferences}
            style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
          >
            <div className="grid-2" style={{ gap: 12 }}>
              <div className="form-group">
                <label className="form-label" htmlFor="settings-currency">
                  Display Currency
                </label>
                <select
                  id="settings-currency"
                  className="select"
                  value={preferences.currency}
                  onChange={(e) => setPreferences({ ...preferences, currency: e.target.value })}
                >
                  {CURRENCY_OPTIONS.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="settings-renewal-days">
                  Renewal Reminder Lead Time
                </label>
                <select
                  id="settings-renewal-days"
                  className="select"
                  value={preferences.renewalAlertDays}
                  onChange={(e) =>
                    setPreferences({
                      ...preferences,
                      renewalAlertDays: Number(e.target.value),
                    })
                  }
                >
                  <option value={1}>1 day before renewal</option>
                  <option value={3}>3 days before renewal</option>
                  <option value={5}>5 days before renewal</option>
                  <option value={7}>7 days before renewal</option>
                </select>
              </div>
            </div>

            <div className="settings-toggle-list">
              <label className="settings-toggle-row" htmlFor="pref-renewal-alerts">
                <div>
                  <div style={{ fontWeight: 600 }}>Subscription &amp; Renewal Alerts</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    Notify before upcoming charges and unused/duplicate plan flags
                  </div>
                </div>
                <input
                  id="pref-renewal-alerts"
                  type="checkbox"
                  checked={preferences.renewalAlerts}
                  onChange={(e) =>
                    setPreferences({ ...preferences, renewalAlerts: e.target.checked })
                  }
                />
              </label>

              <label className="settings-toggle-row" htmlFor="pref-budget-alerts">
                <div>
                  <div style={{ fontWeight: 600 }}>Budget Threshold Warnings</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    Warn when monthly category spending exceeds 85% of limit
                  </div>
                </div>
                <input
                  id="pref-budget-alerts"
                  type="checkbox"
                  checked={preferences.budgetAlerts}
                  onChange={(e) =>
                    setPreferences({ ...preferences, budgetAlerts: e.target.checked })
                  }
                />
              </label>

              <label className="settings-toggle-row" htmlFor="pref-ai-digest">
                <div>
                  <div style={{ fontWeight: 600 }}>Weekly AI Financial Digest</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    Receive weekly savings opportunities and cashflow summaries
                  </div>
                </div>
                <input
                  id="pref-ai-digest"
                  type="checkbox"
                  checked={preferences.aiWeeklyDigest}
                  onChange={(e) =>
                    setPreferences({ ...preferences, aiWeeklyDigest: e.target.checked })
                  }
                />
              </label>
            </div>

            <div
              style={{
                fontSize: 12,
                color: 'var(--text-muted)',
                background: 'var(--bg-app)',
                padding: '9px 12px',
                borderRadius: 'var(--radius-sm)',
              }}
            >
              Appearance: <strong>FinWise Light</strong> (default workspace theme).
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 4 }}>
              <button type="submit" className="btn btn-primary" disabled={savingPrefs}>
                <Save size={15} aria-hidden="true" />
                <span>{savingPrefs ? 'Saving Preferences...' : 'Save Preferences'}</span>
              </button>
            </div>
          </form>
        </div>
      </section>

      <section className="grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Security &amp; Password</h2>
              <p className="card-subtitle">Update your account password</p>
            </div>
            <Lock size={18} color="var(--text-muted)" aria-hidden="true" />
          </div>

          {!USE_MOCKS && (
            <div className="alert-banner alert-warning" role="note" style={{ marginBottom: 14, padding: 11 }}>
              <AlertCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
              <span style={{ fontSize: 13 }}>
                Password updates are not yet supported by the backend API.
              </span>
            </div>
          )}

          {passwordStatus.message && (
            <div
              className={`alert-banner alert-${passwordStatus.type}`}
              role="status"
              style={{ marginBottom: 14, padding: 11 }}
            >
              {passwordStatus.type === 'success' && <CheckCircle2 size={16} aria-hidden="true" />}
              <span style={{ fontSize: 13 }}>{passwordStatus.message}</span>
            </div>
          )}

          <form
            onSubmit={handleChangePassword}
            noValidate
            style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
          >
            <div className="form-group">
              <label className="form-label" htmlFor="settings-current-password">
                Current Password
              </label>
              <div className="password-field">
                <input
                  id="settings-current-password"
                  type={showPasswords.current ? 'text' : 'password'}
                  autoComplete="current-password"
                  className={`input ${passwordErrors.currentPassword ? 'input-error' : ''}`}
                  value={passwordForm.currentPassword}
                  onChange={(e) =>
                    setPasswordForm({ ...passwordForm, currentPassword: e.target.value })
                  }
                  disabled={!USE_MOCKS || savingPassword}
                  aria-invalid={Boolean(passwordErrors.currentPassword)}
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() =>
                    setShowPasswords((prev) => ({ ...prev, current: !prev.current }))
                  }
                  aria-label={showPasswords.current ? 'Hide current password' : 'Show current password'}
                >
                  {showPasswords.current ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {passwordErrors.currentPassword && (
                <span className="field-error">{passwordErrors.currentPassword}</span>
              )}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="settings-new-password">
                New Password
              </label>
              <div className="password-field">
                <input
                  id="settings-new-password"
                  type={showPasswords.next ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Minimum 8 characters"
                  className={`input ${passwordErrors.newPassword ? 'input-error' : ''}`}
                  value={passwordForm.newPassword}
                  onChange={(e) =>
                    setPasswordForm({ ...passwordForm, newPassword: e.target.value })
                  }
                  disabled={!USE_MOCKS || savingPassword}
                  aria-invalid={Boolean(passwordErrors.newPassword)}
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPasswords((prev) => ({ ...prev, next: !prev.next }))}
                  aria-label={showPasswords.next ? 'Hide new password' : 'Show new password'}
                >
                  {showPasswords.next ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {passwordErrors.newPassword && (
                <span className="field-error">{passwordErrors.newPassword}</span>
              )}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="settings-confirm-password">
                Confirm New Password
              </label>
              <div className="password-field">
                <input
                  id="settings-confirm-password"
                  type={showPasswords.confirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  className={`input ${passwordErrors.confirmPassword ? 'input-error' : ''}`}
                  value={passwordForm.confirmPassword}
                  onChange={(e) =>
                    setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })
                  }
                  disabled={!USE_MOCKS || savingPassword}
                  aria-invalid={Boolean(passwordErrors.confirmPassword)}
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() =>
                    setShowPasswords((prev) => ({ ...prev, confirm: !prev.confirm }))
                  }
                  aria-label={showPasswords.confirm ? 'Hide confirm password' : 'Show confirm password'}
                >
                  {showPasswords.confirm ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {passwordErrors.confirmPassword && (
                <span className="field-error">{passwordErrors.confirmPassword}</span>
              )}
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                flexWrap: 'wrap',
              }}
            >
              {USE_MOCKS && (
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Demo current password defaults to <code>demo1234</code>.
                </span>
              )}
              <button
                type="submit"
                className="btn btn-secondary"
                disabled={!USE_MOCKS || savingPassword}
                style={{ marginLeft: 'auto' }}
              >
                {savingPassword ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card-header" style={{ marginBottom: 0 }}>
            <div>
              <h2 className="card-title">Account &amp; Session</h2>
              <p className="card-subtitle">Environment connection and sign-out controls</p>
            </div>
            <ShieldCheck size={18} color="var(--brand-primary)" aria-hidden="true" />
          </div>

          <div
            style={{
              padding: 14,
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 600 }}>API Mode</span>
              <span className={`badge ${USE_MOCKS ? 'badge-ai' : 'badge-success'}`}>
                {USE_MOCKS ? 'Mock Dev Mode' : 'Live Backend Mode'}
              </span>
            </div>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              {USE_MOCKS
                ? 'Saved profile and preference changes are persisted locally in your browser so they remain after refreshing.'
                : 'Connected to your configured backend /api/v1 service.'}
            </p>
          </div>

          <div style={{ marginTop: 'auto', display: 'flex', justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-danger-soft" onClick={handleSignOut}>
              <LogOut size={15} aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </section>
    </>
  );
}

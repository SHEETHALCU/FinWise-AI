import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import AuthShell from '../components/AuthShell';
import { useAuth } from '../context/AuthContext';
import { USE_MOCKS } from '../services/apiClient';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState(USE_MOCKS ? 'aarav@finwise.ai' : '');
  const [password, setPassword] = useState(USE_MOCKS ? 'demo1234' : '');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const validate = () => {
    const next = {};
    if (!EMAIL_PATTERN.test(email.trim())) {
      next.email = 'Enter a valid email address.';
    }
    if (password.length < 6) {
      next.password = 'Password must be at least 6 characters.';
    }
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    if (!validate()) return;

    setLoading(true);
    try {
      await login({ email: email.trim(), password });
      navigate('/dashboard');
    } catch (err) {
      setServerError(err.message || 'Unable to sign in. Check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const fillDemoCredentials = () => {
    setEmail('aarav@finwise.ai');
    setPassword('demo1234');
    setFieldErrors({});
    setServerError('');
  };

  return (
    <AuthShell
      activeTab="login"
      title="Welcome back"
      subtitle="Sign in to view your dashboard, subscriptions, and AI insights."
    >
      {serverError && (
        <div className="alert-banner alert-danger" role="alert" style={{ padding: 10 }}>
          <span style={{ fontSize: 13 }}>{serverError}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        noValidate
        style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
      >
        <div className="form-group">
          <label className="form-label" htmlFor="login-email">
            Email Address
          </label>
          <input
            id="login-email"
            className={`input ${fieldErrors.email ? 'input-error' : ''}`}
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(fieldErrors.email)}
          />
          {fieldErrors.email && <span className="field-error">{fieldErrors.email}</span>}
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="login-password">
            Password
          </label>
          <div className="password-field">
            <input
              id="login-password"
              className={`input ${fieldErrors.password ? 'input-error' : ''}`}
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={Boolean(fieldErrors.password)}
            />
            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          {fieldErrors.password && <span className="field-error">{fieldErrors.password}</span>}
        </div>

        <button type="submit" className="btn btn-primary" disabled={loading}>
          <span>{loading ? 'Signing in...' : 'Sign In'}</span>
          <ArrowRight size={16} />
        </button>
      </form>

      {USE_MOCKS && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            paddingTop: 4,
          }}
        >
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            Demo credentials pre-filled for Mock Mode.
          </span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={fillDemoCredentials}
          >
            Reset Demo
          </button>
        </div>
      )}

      <p style={{ fontSize: 13, color: 'var(--text-secondary)', textAlign: 'center' }}>
        New to FinWise AI?{' '}
        <Link to="/register" style={{ color: 'var(--brand-primary)', fontWeight: 600 }}>
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
}

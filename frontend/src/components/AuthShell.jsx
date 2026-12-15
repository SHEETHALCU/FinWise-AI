import { Link } from 'react-router-dom';
import { CheckCircle2, ShieldCheck, Sparkles } from 'lucide-react';

export default function AuthShell({ activeTab, title, subtitle, children }) {
  return (
    <div className="auth-page">
      <section className="auth-hero">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="brand-mark">FW</div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 18 }}>FinWise AI</div>
            <div style={{ fontSize: 12, color: '#94a3b8' }}>
              Intelligent Personal Finance Platform
            </div>
          </div>
        </div>

        <div style={{ maxWidth: 460 }}>
          <span
            className="badge"
            style={{
              background: 'rgba(16, 185, 129, 0.16)',
              color: '#34d399',
              marginBottom: 18,
            }}
          >
            <Sparkles size={13} /> AI Subscription &amp; Budget Intelligence
          </span>
          <h2 style={{ fontSize: 34, color: '#ffffff', lineHeight: 1.2, marginBottom: 16 }}>
            Stop leaking money to forgotten subscriptions.
          </h2>
          <p style={{ color: '#cbd5e1', fontSize: 15, lineHeight: 1.6, marginBottom: 28 }}>
            FinWise AI detects recurring charges, flags duplicate or unused plans, tracks
            income &amp; expenses, and gives you an AI financial coach in one workspace.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {[
              'Automated detection of forgotten & duplicate subscriptions',
              'Smart category budgets, debt payoff & goal tracking',
              'Conversational AI financial assistant backed by your cashflow',
            ].map((item) => (
              <div
                key={item}
                style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#e2e8f0' }}
              >
                <CheckCircle2 size={18} color="#34d399" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#94a3b8', fontSize: 12 }}>
          <ShieldCheck size={16} color="#34d399" />
          <span>Connected via /api/v1/auth/* — FinWise AI Frontend</span>
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <div>
            <h1 style={{ fontSize: 24, marginBottom: 6 }}>{title}</h1>
            <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>{subtitle}</p>
          </div>

          <nav
            aria-label="Authentication mode"
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              background: 'var(--bg-subtle)',
              padding: 4,
              borderRadius: 'var(--radius-sm)',
              gap: 4,
            }}
          >
            <Link
              to="/login"
              className={`btn btn-sm ${activeTab === 'login' ? 'btn-secondary' : 'btn-ghost'}`}
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className={`btn btn-sm ${activeTab === 'register' ? 'btn-secondary' : 'btn-ghost'}`}
            >
              Register
            </Link>
          </nav>

          {children}
        </div>
      </section>
    </div>
  );
}

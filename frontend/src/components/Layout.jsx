import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bot,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  PiggyBank,
  Receipt,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { healthApi, subscriptionsApi, USE_MOCKS } from '../services/apiClient';

const PAGE_TITLES = {
  '/dashboard': 'Financial Overview',
  '/subscriptions': 'Subscription Intelligence',
  '/transactions': 'Income & Expenses',
  '/planning': 'Budgets, Debts & Goals',
  '/assistant': 'AI Financial Assistant',
  '/settings': 'Profile & Settings',
};

export default function Layout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [alertCount, setAlertCount] = useState(0);
  const [apiStatus, setApiStatus] = useState(USE_MOCKS ? 'mock' : 'checking');

  useEffect(() => {
    let mounted = true;
    const refreshAlertCount = () => {
      subscriptionsApi
        .list()
        .then((subs) => {
          if (!mounted) return;
          const flagged = subs.filter(
            (s) => s.status === 'unused' || s.status === 'duplicate'
          ).length;
          setAlertCount(flagged);
        })
        .catch(() => {});
    };

    refreshAlertCount();

    healthApi
      .check()
      .then((res) => {
        if (!mounted) return;
        setApiStatus(res.mode === 'mock' ? 'mock' : 'live');
      })
      .catch(() => {
        if (mounted) setApiStatus('offline');
      });

    window.addEventListener('finwise:subscriptions-updated', refreshAlertCount);

    return () => {
      mounted = false;
      window.removeEventListener('finwise:subscriptions-updated', refreshAlertCount);
    };
  }, [location.pathname]);

  const pageTitle = PAGE_TITLES[location.pathname] || 'FinWise AI';
  const initials = (user?.name || 'FW')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="app-shell">
      <div
        className={`sidebar-overlay ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-mark">FW</div>
          <div>
            <span className="brand-title">FinWise AI</span>
            <span className="brand-subtitle">Finance &amp; Subscriptions</span>
          </div>
          <button
            type="button"
            className="mobile-menu-btn"
            style={{ marginLeft: 'auto', background: 'transparent', color: '#cbd5e1', border: 'none' }}
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          <div className="nav-section-label">Workspace</div>

          <NavLink
            to="/dashboard"
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            onClick={() => setSidebarOpen(false)}
          >
            <LayoutDashboard size={18} />
            <span>Dashboard</span>
          </NavLink>

          <NavLink
            to="/subscriptions"
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            onClick={() => setSidebarOpen(false)}
          >
            <CreditCard size={18} />
            <span>Subscriptions</span>
            {alertCount > 0 && <span className="nav-badge">{alertCount}</span>}
          </NavLink>

          <NavLink
            to="/transactions"
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            onClick={() => setSidebarOpen(false)}
          >
            <Receipt size={18} />
            <span>Transactions</span>
          </NavLink>

          <NavLink
            to="/planning"
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            onClick={() => setSidebarOpen(false)}
          >
            <PiggyBank size={18} />
            <span>Budgets &amp; Goals</span>
          </NavLink>

          <div className="nav-section-label">Intelligence</div>

          <NavLink
            to="/assistant"
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            onClick={() => setSidebarOpen(false)}
          >
            <Bot size={18} />
            <span>AI Assistant</span>
          </NavLink>

          <div className="nav-section-label">Account</div>

          <NavLink
            to="/settings"
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            onClick={() => setSidebarOpen(false)}
          >
            <Settings size={18} />
            <span>Settings</span>
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className="user-chip user-chip-link"
            onClick={() => {
              navigate('/settings');
              setSidebarOpen(false);
            }}
            title="Open Profile & Settings"
          >
            <div className="user-avatar">{initials}</div>
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontWeight: 600,
                  fontSize: 13,
                  color: '#fff',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {user?.name || 'Demo User'}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: '#94a3b8',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {user?.email || 'user@finwise.ai'}
              </div>
            </div>
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ color: '#cbd5e1', justifyContent: 'flex-start' }}
            onClick={handleLogout}
          >
            <LogOut size={16} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={18} />
            </button>
            <div>
              <h1 className="topbar-title">{pageTitle}</h1>
            </div>
          </div>

          <div className="topbar-right">
            <span
              className={`badge ${
                apiStatus === 'live'
                  ? 'badge-success'
                  : apiStatus === 'mock'
                  ? 'badge-ai'
                  : 'badge-warning'
              }`}
              title="Backend connection status"
            >
              {apiStatus === 'live'
                ? 'API Connected'
                : apiStatus === 'mock'
                ? 'Mock Dev Mode'
                : 'Backend Offline'}
            </span>

            {location.pathname !== '/assistant' && (
              <button
                type="button"
                className="btn btn-ai btn-sm"
                onClick={() => navigate('/assistant')}
                aria-label="Ask FinWise AI"
              >
                <Sparkles size={14} aria-hidden="true" />
                <span className="topbar-ai-label">Ask FinWise AI</span>
              </button>
            )}
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

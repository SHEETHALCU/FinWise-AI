import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi, USE_MOCKS } from '../services/apiClient';

const AuthContext = createContext(null);

const TOKEN_KEY = 'finwise_token';
const USER_KEY = 'finwise_user';

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(() => {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  });

  const persistSession = (nextToken, nextUser) => {
    localStorage.setItem(TOKEN_KEY, nextToken);
    localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
  };

  const login = async (credentials) => {
    const res = await authApi.login(credentials);
    persistSession(res.token, res.user);
    return res.user;
  };

  const register = async (payload) => {
    const res = await authApi.register(payload);
    persistSession(res.token, res.user);
    return res.user;
  };

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      logout();
    };
    window.addEventListener('finwise:unauthorized', handleUnauthorized);
    return () => {
      window.removeEventListener('finwise:unauthorized', handleUnauthorized);
    };
  }, [logout]);

  useEffect(() => {
    if (USE_MOCKS || !token) return;
    let active = true;
    authApi
      .getCurrentUser()
      .then((profile) => {
        if (!active || !profile) return;
        setUser(profile);
        localStorage.setItem(USER_KEY, JSON.stringify(profile));
      })
      .catch(() => {
        // 401 is handled globally via finwise:unauthorized; transient network errors preserve session
      });
    return () => {
      active = false;
    };
  }, [token]);

  const updateUser = useCallback((nextFields) => {
    setUser((prev) => {
      const mergedSettings = nextFields?.settings
        ? { ...(prev?.settings || {}), ...nextFields.settings }
        : prev?.settings;
      const updated = {
        ...(prev || {}),
        ...nextFields,
        ...(mergedSettings ? { settings: mergedSettings } : {}),
      };
      localStorage.setItem(USER_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  const currency = user?.settings?.currency || 'USD';

  const value = useMemo(
    () => ({
      token,
      user,
      currency,
      isAuthenticated: Boolean(token && user),
      login,
      register,
      logout,
      updateUser,
    }),
    [token, user, currency, logout, updateUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

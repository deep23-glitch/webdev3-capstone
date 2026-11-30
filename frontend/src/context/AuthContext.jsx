import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api, { TOKEN_KEY, USER_KEY } from '../api/client';

const AuthContext = createContext(null);

const readStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
  } catch {
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(readStoredUser);
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [booting, setBooting] = useState(Boolean(localStorage.getItem(TOKEN_KEY)));

  const persist = useCallback((nextToken, nextUser) => {
    if (nextToken) localStorage.setItem(TOKEN_KEY, nextToken);
    else localStorage.removeItem(TOKEN_KEY);

    if (nextUser) localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    else localStorage.removeItem(USER_KEY);

    setToken(nextToken || null);
    setUser(nextUser || null);
  }, []);

  const logout = useCallback(() => persist(null, null), [persist]);

  /**
   * On first load, re-validate the stored token against /auth/me so a user
   * deactivated by an admin is logged out instead of seeing empty dashboards.
   */
  useEffect(() => {
    let cancelled = false;

    const bootstrap = async () => {
      if (!localStorage.getItem(TOKEN_KEY)) {
        setBooting(false);
        return;
      }
      try {
        const { data } = await api.get('/api/auth/me');
        if (!cancelled) persist(localStorage.getItem(TOKEN_KEY), data.data);
      } catch {
        if (!cancelled) logout();
      } finally {
        if (!cancelled) setBooting(false);
      }
    };

    bootstrap();
    return () => {
      cancelled = true;
    };
  }, [persist, logout]);

  // React to a 401 from any request (token expired / account revoked)
  useEffect(() => {
    const onUnauthorized = () => logout();
    window.addEventListener('medislot:unauthorized', onUnauthorized);
    return () => window.removeEventListener('medislot:unauthorized', onUnauthorized);
  }, [logout]);

  const login = useCallback(
    async (email, password) => {
      const { data } = await api.post('/api/auth/login', { email, password });
      persist(data.data.token, data.data.user);
      return data.data.user;
    },
    [persist],
  );

  const register = useCallback(
    async (payload) => {
      const { data } = await api.post('/api/auth/register', payload);
      persist(data.data.token, data.data.user);
      return data.data;
    },
    [persist],
  );

  const refreshUser = useCallback(async () => {
    const { data } = await api.get('/api/auth/me');
    persist(localStorage.getItem(TOKEN_KEY), data.data);
    return data.data;
  }, [persist]);

  const value = useMemo(
    () => ({
      user,
      token,
      booting,
      isAuthenticated: Boolean(token && user),
      role: user?.role ?? null,
      login,
      register,
      logout,
      refreshUser,
      setUser,
    }),
    [user, token, booting, login, register, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
};

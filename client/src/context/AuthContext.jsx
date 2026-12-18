import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { authApi } from '../api';
import { clearStoredToken, getStoredToken, storeToken } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => getStoredToken());
  const [loading, setLoading] = useState(Boolean(getStoredToken()));
  const sessionExpiredRef = useRef(false);

  const clearSession = useCallback((message) => {
    clearStoredToken();
    setToken(null);
    setUser(null);
    setLoading(false);
    if (message) toast.error(message);
  }, []);

  const refresh = useCallback(async () => {
    if (!getStoredToken()) {
      setUser(null);
      setLoading(false);
      return null;
    }
    try {
      const data = await authApi.me();
      setUser(data.user);
      return data.user;
    } catch (error) {
      if (error?.response?.status === 401) {
        clearSession();
      }
      return null;
    } finally {
      setLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    const handler = (event) => {
      if (sessionExpiredRef.current) return;
      sessionExpiredRef.current = true;
      clearSession(event.detail?.message || 'Your session has expired. Please sign in again.');
      window.setTimeout(() => {
        sessionExpiredRef.current = false;
      }, 4000);
    };
    window.addEventListener('ekora:session-expired', handler);
    return () => window.removeEventListener('ekora:session-expired', handler);
  }, [clearSession]);

  const login = useCallback((accessToken, nextUser) => {
    storeToken(accessToken);
    setToken(accessToken);
    setUser(nextUser);
    setLoading(false);
  }, []);

  const logout = useCallback(
    async ({ everywhere = false } = {}) => {
      try {
        if (everywhere) await authApi.logoutAll();
        else await authApi.logout();
      } catch {
        // A local sign-out should still succeed if the network request fails.
      }
      clearSession();
    },
    [clearSession]
  );

  const updateUser = useCallback((next) => {
    setUser((current) => {
      if (!current) return current;
      const patch = typeof next === 'function' ? next(current) : next;
      return patch ? { ...current, ...patch } : current;
    });
  }, []);

  const applySelf = useCallback((nextUser) => {
    if (nextUser) setUser(nextUser);
  }, []);

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      isAuthenticated: Boolean(user && token),
      isAdmin: user?.role === 'admin',
      login,
      logout,
      refresh,
      updateUser,
      applySelf,
      clearSession,
    }),
    [user, token, loading, login, logout, refresh, updateUser, applySelf, clearSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}

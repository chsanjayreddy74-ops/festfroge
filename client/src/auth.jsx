import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, getToken, setToken, setUnauthorizedHandler } from './lib/api.js';
import { useToast } from './toast.jsx';

const AuthContext = createContext(null);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

/** Where each role lands after logging in. */
export const homeFor = (user) => (user && user.role === 'organiser' ? '/organiser' : '/my');

export function AuthProvider({ children }) {
  const toast = useToast();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(getToken()));

  const logout = useCallback(
    (message) => {
      setToken(null);
      setUser(null);
      if (typeof message === 'string') toast.info(message);
    },
    [toast],
  );

  // Any 401 from a protected call (expired token) signs the user out.
  useEffect(() => {
    setUnauthorizedHandler(() => logout('Your session expired – please log in again.'));
  }, [logout]);

  // Restore the session on first load.
  useEffect(() => {
    if (!getToken()) return undefined;
    let alive = true;
    api
      .get('/auth/me')
      .then((d) => alive && setUser(d.user))
      .catch(() => setToken(null))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  const finish = useCallback((data) => {
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const login = useCallback(async (identifier, password) => finish(await api.post('/auth/login', { identifier, password })), [finish]);
  const register = useCallback(async (payload) => finish(await api.post('/auth/register', payload)), [finish]);

  const value = useMemo(() => ({ user, loading, login, register, logout }), [user, loading, login, register, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

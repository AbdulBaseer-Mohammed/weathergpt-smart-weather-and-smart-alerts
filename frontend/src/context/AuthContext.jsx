import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem('weathergpt_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('weathergpt_token'));
  const [loading, setLoading] = useState(Boolean(token));

  const logout = useCallback(() => {
    localStorage.removeItem('weathergpt_token');
    localStorage.removeItem('weathergpt_user');
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    const onUnauthorized = () => logout();
    window.addEventListener('weathergpt:unauthorized', onUnauthorized);
    return () => window.removeEventListener('weathergpt:unauthorized', onUnauthorized);
  }, [logout]);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    let mounted = true;
    authApi
      .me()
      .then((me) => {
        if (mounted) {
          setUser(me);
          localStorage.setItem('weathergpt_user', JSON.stringify(me));
        }
      })
      .catch(() => {
        if (mounted) logout();
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [token, logout]);

  const login = async (credentials) => {
    const data = await authApi.login(credentials);
    localStorage.setItem('weathergpt_token', data.access_token);
    localStorage.setItem('weathergpt_user', JSON.stringify(data.user));
    setToken(data.access_token);
    setUser(data.user);
    return data.user;
  };

  const register = async (payload) => {
    const data = await authApi.register(payload);
    localStorage.setItem('weathergpt_token', data.access_token);
    localStorage.setItem('weathergpt_user', JSON.stringify(data.user));
    setToken(data.access_token);
    setUser(data.user);
    return data.user;
  };

  const refreshUser = async () => {
    const me = await authApi.me();
    setUser(me);
    localStorage.setItem('weathergpt_user', JSON.stringify(me));
    return me;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(token && user),
        login,
        register,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

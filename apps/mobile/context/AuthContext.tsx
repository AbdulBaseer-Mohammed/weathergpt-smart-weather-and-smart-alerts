import React, { createContext, useContext, useEffect, useState } from 'react';
import { authService, getStoredToken, setStoredToken } from '../services/api';
import { registerMobilePushToken } from '../services/notifications';

interface User {
  id: number;
  email: string;
  full_name: string;
  preferred_language: 'en' | 'hi' | 'te';
  default_location: string;
}

interface AuthCtx {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: {
    email: string;
    full_name: string;
    password: string;
    default_location: string;
    preferred_language: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthCtx>({} as AuthCtx);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const tok = await getStoredToken();
      if (tok) {
        try {
          const me = await authService.me();
          setUser(me);
          registerMobilePushToken().catch(() => {});
        } catch {
          await setStoredToken(null);
        }
      }
      setLoading(false);
    })();
  }, []);

  const login = async (email: string, password: string) => {
    const res = await authService.login(email, password);
    await setStoredToken(res.access_token);
    setUser(res.user);
    registerMobilePushToken().catch(() => {});
  };

  const register = async (payload: {
    email: string;
    full_name: string;
    password: string;
    default_location: string;
    preferred_language: string;
  }) => {
    const res = await authService.register(payload);
    await setStoredToken(res.access_token);
    setUser(res.user);
    registerMobilePushToken().catch(() => {});
  };

  const logout = async () => {
    await setStoredToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

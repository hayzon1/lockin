import React, { createContext, useContext, useEffect, useState } from 'react';
import { User } from '../types';
import * as api from '../services/api';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (
    email: string,
    password: string,
    confirmPassword: string,
    fullName?: string,
    age?: number,
    gender?: string
  ) => Promise<User>;
  loginWithLink: (token: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const checkSession = async () => {
    try {
      const session = await api.getSession();
      if (session.authenticated && session.user) {
        setUser(session.user);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkSession();
  }, []);

  const login = async (email: string, password: string) => {
    const loggedUser = await api.login({ email, password });
    setUser(loggedUser);
  };

  const loginWithLink = async (token: string) => {
    const linkedUser = await api.consumeLoginLink(token);
    setUser(linkedUser);
  };

  const register = async (
    email: string,
    password: string,
    confirmPassword: string,
    fullName?: string,
    age?: number,
    gender?: string
  ) => {
    const regUser = await api.register({ email, password, confirmPassword, fullName, age, gender });
    if (regUser.emailVerified) {
      setUser(regUser);
    }
    return regUser;
  };

  const logout = async () => {
    try {
      await api.logout();
    } finally {
      setUser(null);
    }
  };

  const refreshUser = async () => {
    try {
      const refreshed = await api.getCurrentUser();
      setUser(refreshed);
    } catch {
      // ignore
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, loginWithLink, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

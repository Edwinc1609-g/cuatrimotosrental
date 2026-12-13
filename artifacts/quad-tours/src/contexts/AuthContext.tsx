import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { getToken, setToken, authFetch } from "@/lib/auth-fetch";
import { setAuthTokenGetter, setBaseUrl } from "@workspace/api-client-react";

const apiUrl = import.meta.env.VITE_API_URL?.trim();
if (import.meta.env.PROD && !apiUrl) {
  throw new Error("VITE_API_URL must be configured for production builds.");
}
setBaseUrl(apiUrl || null);

export interface AuthCompany {
  id: number;
  code: string;
  name: string;
  active: boolean;
  trialEndsAt: string | null;
}

export interface AuthUser {
  id: number;
  companyId: number;
  name: string;
  email: string;
  role: string;
  active: boolean;
}

interface AuthState {
  token: string | null;
  user: AuthUser | null;
  company: AuthCompany | null;
  isLoading: boolean;
}

interface AuthContextValue extends AuthState {
  login: (companyCode: string, email: string, password: string, requiredRole?: string) => Promise<AuthUser>;
  logout: () => void;
  register: (data: {
    companyName: string;
    companyCode: string;
    adminName: string;
    adminEmail: string;
    adminPassword: string;
  }) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  token: null, user: null, company: null, isLoading: true,
  login: async () => { throw new Error("AuthProvider is missing"); }, logout: () => {}, register: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({
    token: getToken(), user: null, company: null, isLoading: true,
  });

  const applySession = useCallback((token: string, user: AuthUser, company: AuthCompany) => {
    setToken(token);
    setAuthTokenGetter(() => token);
    setState({ token, user, company, isLoading: false });
  }, []);

  // On mount, restore session from stored token
  useEffect(() => {
    const token = getToken();
    if (!token) { setState(s => ({ ...s, isLoading: false })); return; }
    // Wire the generated api-client's token getter immediately so queries work
    setAuthTokenGetter(() => token);
    authFetch("/api/auth/me")
      .then((data: { user: AuthUser; company: AuthCompany }) => {
        setState({ token, user: data.user, company: data.company, isLoading: false });
      })
      .catch(() => {
        setToken(null);
        setAuthTokenGetter(null);
        setState({ token: null, user: null, company: null, isLoading: false });
      });
  }, []);

  const login = useCallback(async (companyCode: string, email: string, password: string, requiredRole?: string) => {
    const data = await authFetch("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ companyCode, email, password }),
    });
    if (requiredRole && data.user.role !== requiredRole) {
      throw new Error("Esta cuenta no tiene el rol requerido para entrar al portal.");
    }
    applySession(data.token, data.user, data.company);
    return data.user as AuthUser;
  }, [applySession]);

  const logout = useCallback(() => {
    setToken(null);
    setAuthTokenGetter(null);
    setState({ token: null, user: null, company: null, isLoading: false });
  }, []);

  const register = useCallback(async (payload: {
    companyName: string; companyCode: string;
    adminName: string; adminEmail: string; adminPassword: string;
  }) => {
    const data = await authFetch("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    applySession(data.token, data.user, data.company);
  }, [applySession]);

  return (
    <AuthContext.Provider value={{ ...state, login, logout, register }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

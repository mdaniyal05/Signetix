import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { authApi } from "../api/auth";
import { onUnauthorized } from "../api/client";
import {
  clearSession,
  hydrateSession,
  setSession as persistSession,
  updateSession,
} from "./session-storage";
import type { AuthResponse, AuthSession } from "../types/api";

interface AuthContextValue {
  session: AuthSession | null;
  isAuthenticated: boolean;
  isHydrating: boolean;
  login: (identifier: string, password: string) => Promise<void>;
  signup: (
    name: string,
    phoneNumber: string,
    email: string,
    password: string,
  ) => Promise<void>;
  logout: () => void;
  patchSession: (patch: Partial<AuthSession>) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function toSession(response: AuthResponse): AuthSession {
  return {
    userId: response._id,
    name: response.name,
    phoneNumber: response.phoneNumber,
    email: response.email,
    accessToken: response.accessToken,
    refreshToken: response.userAuthenticationRecord?.refreshToken ?? "",
    profilePicture: response.profilePicture,
    profileStatus: response.profileStatus,
    isVerified: response.userAuthenticationRecord?.isVerified,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSessionState] = useState<AuthSession | null>(null);
  const [isHydrating, setIsHydrating] = useState(true);

  useEffect(() => {
    let active = true;
    hydrateSession().then((restored) => {
      if (!active) return;
      setSessionState(restored);
      setIsHydrating(false);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => onUnauthorized(() => setSessionState(null)), []);

  const login = useCallback(async (identifier: string, password: string) => {
    const response = await authApi.login(identifier, password);
    const next = toSession(response);
    persistSession(next);
    setSessionState(next);
  }, []);

  const signup = useCallback(
    async (
      name: string,
      phoneNumber: string,
      email: string,
      password: string,
    ) => {
      const response = await authApi.signup(name, phoneNumber, email, password);
      const next = toSession(response);
      persistSession(next);
      setSessionState(next);
    },
    [],
  );

  const logout = useCallback(() => {
    clearSession();
    setSessionState(null);
  }, []);

  const patchSession = useCallback((patch: Partial<AuthSession>) => {
    updateSession(patch);
    setSessionState((current) =>
      current ? { ...current, ...patch } : current,
    );
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      isAuthenticated: session !== null,
      isHydrating,
      login,
      signup,
      logout,
      patchSession,
    }),
    [session, isHydrating, login, signup, logout, patchSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
}

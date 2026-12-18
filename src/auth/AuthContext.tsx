import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import * as authApi from '@/api/auth';
import { bindTokenStore } from '@/api/client';
import type { AuthUser, EducationInput } from '@/api/types';
import { clearTokens, loadTokens, saveTokens } from '@/auth/token-storage';

type AuthContextValue = {
  user: AuthUser | null;
  accessToken: string | null;
  refreshToken: string | null;
  bootstrapping: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (input: {
    fullName: string;
    email: string;
    password: string;
    phone?: string;
    education: EducationInput;
  }) => Promise<void>;
  verifyEmail: (email: string, token: string) => Promise<void>;
  resendVerification: (email: string) => Promise<void>;
  forgotPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState<string | null>(null);
  const [bootstrapping, setBootstrapping] = useState(true);

  const accessRef = useRef<string | null>(null);
  const refreshRef = useRef<string | null>(null);

  const persistTokens = useCallback(async (access: string, refresh?: string | null) => {
    accessRef.current = access;
    setAccessToken(access);
    if (refresh) {
      refreshRef.current = refresh;
      setRefreshToken(refresh);
    }
    await saveTokens(access, refresh);
  }, []);

  const wipeSession = useCallback(async () => {
    accessRef.current = null;
    refreshRef.current = null;
    setAccessToken(null);
    setRefreshToken(null);
    setUser(null);
    await clearTokens();
  }, []);

  useEffect(() => {
    bindTokenStore({
      getAccessToken: () => accessRef.current,
      getRefreshToken: () => refreshRef.current,
      setTokens: persistTokens,
      clearTokens: wipeSession,
    });
  }, [persistTokens, wipeSession]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const stored = await loadTokens();
        if (cancelled) return;
        if (!stored.accessToken) {
          setBootstrapping(false);
          return;
        }
        accessRef.current = stored.accessToken;
        refreshRef.current = stored.refreshToken;
        setAccessToken(stored.accessToken);
        setRefreshToken(stored.refreshToken);
        try {
          const me = await authApi.fetchMe();
          if (!cancelled) setUser(me);
        } catch {
          if (stored.refreshToken) {
            try {
              const refreshed = await authApi.refreshSession(stored.refreshToken);
              await persistTokens(
                refreshed.accessToken,
                refreshed.refreshToken ?? stored.refreshToken
              );
              const me = await authApi.fetchMe();
              if (!cancelled) setUser(me);
            } catch {
              await wipeSession();
            }
          } else {
            await wipeSession();
          }
        }
      } finally {
        if (!cancelled) setBootstrapping(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [persistTokens, wipeSession]);

  const login = useCallback(
    async (email: string, password: string) => {
      const data = await authApi.login({ email, password });
      await persistTokens(data.accessToken, data.refreshToken ?? null);
      setUser(data.user);
    },
    [persistTokens]
  );

  const register = useCallback(
    async (input: {
      fullName: string;
      email: string;
      password: string;
      phone?: string;
      education: EducationInput;
    }) => {
      await authApi.register(input);
    },
    []
  );

  const verifyEmail = useCallback(async (email: string, token: string) => {
    await authApi.verifyEmail({ email, token });
  }, []);

  const resendVerification = useCallback(async (email: string) => {
    await authApi.resendVerification(email);
  }, []);

  const forgotPassword = useCallback(async (email: string) => {
    await authApi.forgotPassword(email);
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout(refreshRef.current);
    } catch {
      /* still clear local session */
    }
    await wipeSession();
  }, [wipeSession]);

  const refreshMe = useCallback(async () => {
    const me = await authApi.fetchMe();
    setUser(me);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      accessToken,
      refreshToken,
      bootstrapping,
      isAuthenticated: Boolean(accessToken && user),
      login,
      register,
      verifyEmail,
      resendVerification,
      forgotPassword,
      logout,
      refreshMe,
    }),
    [
      user,
      accessToken,
      refreshToken,
      bootstrapping,
      login,
      register,
      verifyEmail,
      resendVerification,
      forgotPassword,
      logout,
      refreshMe,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

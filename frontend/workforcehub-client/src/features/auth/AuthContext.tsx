import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { registerSessionHandler, setAccessToken } from '../../lib/apiClient';
import { queryClient } from '../../lib/queryClient';
import type { AuthSession, UserProfile } from '../../types/auth';
import type { HealthStatus } from '../../types/health';
import {
  authApi,
  type BootstrapAdminPayload,
  type LoginPayload,
  type RegisterPayload,
} from './authApi';
import { AuthContext, type AuthContextValue } from './useAuth';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [accessTokenExpiresAtUtc, setAccessTokenExpiresAtUtc] = useState<string | null>(null);
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const [requiresInitialAdmin, setRequiresInitialAdmin] = useState<boolean | null>(null);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [healthError, setHealthError] = useState(false);

  const applySession = useCallback((session: AuthSession | null) => {
    if (session) {
      setAccessToken(session.accessToken);
      setAccessTokenExpiresAtUtc(session.accessTokenExpiresAtUtc);
      setUser(session.user);
      setRequiresInitialAdmin(false);
    } else {
      setAccessToken(null);
      setAccessTokenExpiresAtUtc(null);
      setUser(null);
    }
  }, []);

  useEffect(() => {
    registerSessionHandler(applySession);
  }, [applySession]);

  const recheckEnvironment = useCallback(async () => {
    try {
      const healthRes = await authApi.getHealth();
      setHealth(healthRes);
      setHealthError(false);

      if (healthRes.database === 'connected') {
        const statusRes = await authApi.getSetupStatus();
        setRequiresInitialAdmin(statusRes.requiresInitialAdmin);
      } else {
        setRequiresInitialAdmin(null);
      }
    } catch {
      setHealthError(true);
      setHealth(null);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function bootstrapSession() {
      try {
        const healthRes = await authApi.getHealth();
        if (!active) return;
        setHealth(healthRes);
        setHealthError(false);

        if (healthRes.database === 'connected') {
          const statusRes = await authApi.getSetupStatus();
          if (!active) return;
          setRequiresInitialAdmin(statusRes.requiresInitialAdmin);

          if (!statusRes.requiresInitialAdmin) {
            try {
              const session = await authApi.refresh();
              if (active) {
                applySession(session);
              }
            } catch {
              if (active) {
                applySession(null);
              }
            }
          }
        }
      } catch {
        if (active) {
          setHealthError(true);
        }
      } finally {
        if (active) {
          setIsBootstrapping(false);
        }
      }
    }

    void bootstrapSession();

    return () => {
      active = false;
    };
  }, [applySession]);

  const login = useCallback(
    async (payload: LoginPayload) => {
      const session = await authApi.login(payload);
      applySession(session);
      queryClient.clear();
      return session;
    },
    [applySession],
  );

  const bootstrapAdmin = useCallback(
    async (payload: BootstrapAdminPayload) => {
      const session = await authApi.bootstrapAdmin(payload);
      applySession(session);
      queryClient.clear();
      return session;
    },
    [applySession],
  );

  const register = useCallback(
    async (payload: RegisterPayload) => {
      const session = await authApi.register(payload);
      applySession(session);
      queryClient.clear();
      return session;
    },
    [applySession],
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      applySession(null);
      queryClient.clear();
    }
  }, [applySession]);

  const refreshProfile = useCallback(async () => {
    const profile = await authApi.getMe();
    setUser(profile);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      accessTokenExpiresAtUtc,
      isAuthenticated: Boolean(user),
      isBootstrapping,
      requiresInitialAdmin,
      health,
      healthError,
      login,
      bootstrapAdmin,
      register,
      logout,
      refreshProfile,
      recheckEnvironment,
    }),
    [
      user,
      accessTokenExpiresAtUtc,
      isBootstrapping,
      requiresInitialAdmin,
      health,
      healthError,
      login,
      bootstrapAdmin,
      register,
      logout,
      refreshProfile,
      recheckEnvironment,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

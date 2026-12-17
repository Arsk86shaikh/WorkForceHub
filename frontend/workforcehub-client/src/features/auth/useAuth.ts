import { createContext, useContext } from 'react';
import type { AuthSession, RegisterResult, UserProfile } from '../../types/auth';
import type { HealthStatus } from '../../types/health';
import type { BootstrapAdminPayload, LoginPayload, RegisterPayload } from './authApi';

export interface AuthContextValue {
  user: UserProfile | null;
  accessTokenExpiresAtUtc: string | null;
  isAuthenticated: boolean;
  isBootstrapping: boolean;
  requiresInitialAdmin: boolean | null;
  health: HealthStatus | null;
  healthError: boolean;
  login: (payload: LoginPayload) => Promise<AuthSession>;
  bootstrapAdmin: (payload: BootstrapAdminPayload) => Promise<AuthSession>;
  register: (payload: RegisterPayload) => Promise<RegisterResult>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  recheckEnvironment: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return ctx;
}

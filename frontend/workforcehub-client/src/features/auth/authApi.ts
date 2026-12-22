import { apiClient } from '../../lib/apiClient';
import type {
  AppRole,
  AuthSession,
  PagedResult,
  RegisterResult,
  SetupStatus,
  UserProfile,
} from '../../types/auth';
import type { DashboardSummary } from '../../types/dashboard';
import type { HealthStatus } from '../../types/health';

export interface LoginPayload {
  email: string;
  password: string;
  role: AppRole;
}

export interface BootstrapAdminPayload {
  fullName: string;
  email: string;
  password: string;
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
  role: AppRole;
  companyName?: string | null;
}

export interface CreateUserPayload {
  fullName: string;
  email: string;
  password: string;
  role: AppRole;
  departmentId?: string | null;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export const authApi = {
  async getHealth(): Promise<HealthStatus> {
    const { data } = await apiClient.get<HealthStatus>('/health');
    return data;
  },

  async getSetupStatus(): Promise<SetupStatus> {
    const { data } = await apiClient.get<SetupStatus>('/v1/auth/setup-status');
    return data;
  },

  async bootstrapAdmin(payload: BootstrapAdminPayload): Promise<AuthSession> {
    const { data } = await apiClient.post<AuthSession>('/v1/auth/bootstrap-admin', payload);
    return data;
  },

  async register(payload: RegisterPayload): Promise<RegisterResult> {
    const { data } = await apiClient.post<RegisterResult>('/v1/auth/register', payload);
    return data;
  },

  async getDashboardSummary(): Promise<DashboardSummary> {
    const { data } = await apiClient.get<DashboardSummary>('/v1/dashboard/summary');
    return data;
  },

  async login(payload: LoginPayload): Promise<AuthSession> {
    const { data } = await apiClient.post<AuthSession>('/v1/auth/login', payload);
    return data;
  },

  async refresh(): Promise<AuthSession> {
    const { data } = await apiClient.post<AuthSession>('/v1/auth/refresh', {});
    return data;
  },

  async logout(): Promise<void> {
    await apiClient.post('/v1/auth/logout', {});
  },

  async getMe(): Promise<UserProfile> {
    const { data } = await apiClient.get<UserProfile>('/v1/auth/me');
    return data;
  },

  async changePassword(payload: ChangePasswordPayload): Promise<void> {
    await apiClient.post('/v1/auth/change-password', payload);
  },

  async listUsers(page = 1, pageSize = 20): Promise<PagedResult<UserProfile>> {
    const { data } = await apiClient.get<PagedResult<UserProfile>>('/v1/auth/users', {
      params: { page, pageSize },
    });
    return data;
  },

  async createUser(payload: CreateUserPayload): Promise<UserProfile> {
    const { data } = await apiClient.post<UserProfile>('/v1/auth/users', payload);
    return data;
  },

  async updateUserStatus(userId: string, isActive: boolean): Promise<UserProfile> {
    const { data } = await apiClient.patch<UserProfile>(
      `/v1/auth/users/${userId}/status`,
      { isActive },
    );
    return data;
  },

  async updateUserDepartment(userId: string, departmentId: string | null): Promise<UserProfile> {
    const { data } = await apiClient.patch<UserProfile>(
      `/v1/auth/users/${userId}/department`,
      { departmentId },
    );
    return data;
  },
};

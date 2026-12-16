import type { AppRole } from '../../types/auth';

export const ROLE_DASHBOARD_PATHS: Record<AppRole, string> = {
  CompanyAdmin: '/dashboard/admin',
  ProjectManager: '/dashboard/manager',
  Supervisor: '/dashboard/supervisor',
  Worker: '/dashboard/worker',
  Client: '/dashboard/client',
};

export function getDashboardRouteForRole(role?: string | null): string {
  if (role && role in ROLE_DASHBOARD_PATHS) {
    return ROLE_DASHBOARD_PATHS[role as AppRole];
  }
  return '/dashboard/worker';
}

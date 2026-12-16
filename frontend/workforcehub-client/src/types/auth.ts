export type AppRole =
  | 'CompanyAdmin'
  | 'ProjectManager'
  | 'Supervisor'
  | 'Worker'
  | 'Client';

export const APP_ROLES: readonly AppRole[] = [
  'CompanyAdmin',
  'ProjectManager',
  'Supervisor',
  'Worker',
  'Client',
] as const;

export const ROLE_META: Record<
  AppRole,
  { label: string; scope: string; badgeClass: string }
> = {
  CompanyAdmin: {
    label: 'Company Admin',
    scope: 'Full company configuration, user provisioning, departments, all projects & audit oversight',
    badgeClass: 'border-amber-300 bg-amber-50 text-amber-800',
  },
  ProjectManager: {
    label: 'Project Manager',
    scope: 'Managed projects, member rosters, milestones, task approvals & project reports',
    badgeClass: 'border-sky-300 bg-sky-50 text-sky-800',
  },
  Supervisor: {
    label: 'Supervisor / Team Lead',
    scope: 'Assigned crews, task distribution, field progress & team attendance review',
    badgeClass: 'border-indigo-300 bg-indigo-50 text-indigo-800',
  },
  Worker: {
    label: 'Worker / Employee',
    scope: 'Own profile, authorized projects, assigned tasks, attendance check-in & leave requests',
    badgeClass: 'border-emerald-300 bg-emerald-50 text-emerald-800',
  },
  Client: {
    label: 'Client',
    scope: 'Read-only or milestone-approval access strictly to explicitly linked client projects',
    badgeClass: 'border-slate-300 bg-slate-100 text-slate-700',
  },
};

export interface SetupStatus {
  requiresInitialAdmin: boolean;
}

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  roles: AppRole[];
  isActive: boolean;
  createdAtUtc: string;
  lastLoginAtUtc: string | null;
}

export interface AuthSession {
  accessToken: string;
  accessTokenExpiresAtUtc: string;
  refreshToken: string;
  refreshTokenExpiresAtUtc: string;
  user: UserProfile;
}

export interface PagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

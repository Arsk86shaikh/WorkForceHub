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
    scope: 'Company configuration, user provisioning, departments, all projects & audit oversight',
    badgeClass:
      'border-[#142D4E]/25 bg-[#142D4E]/10 text-[#142D4E] dark:border-sky-400/35 dark:bg-sky-500/15 dark:text-sky-200',
  },
  ProjectManager: {
    label: 'Project Manager',
    scope: 'Managed projects, member rosters, milestones, task approvals & project reports',
    badgeClass:
      'border-[#0D9488]/30 bg-[#0D9488]/10 text-[#0F766E] dark:border-teal-400/35 dark:bg-teal-500/15 dark:text-teal-200',
  },
  Supervisor: {
    label: 'Supervisor / Team Lead',
    scope: 'Assigned crews, task distribution, field progress & team attendance review',
    badgeClass:
      'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-400/35 dark:bg-sky-500/15 dark:text-sky-200',
  },
  Worker: {
    label: 'Worker / Employee',
    scope: 'Own profile, authorized projects, assigned tasks, attendance check-in & leave requests',
    badgeClass:
      'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-200',
  },
  Client: {
    label: 'Client',
    scope: 'Read-only or milestone-approval access strictly to explicitly linked client projects',
    badgeClass:
      'border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200',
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
  departmentId?: string | null;
  departmentName?: string | null;
}

export interface AuthSession {
  accessToken: string;
  accessTokenExpiresAtUtc: string;
  refreshToken: string;
  refreshTokenExpiresAtUtc: string;
  user: UserProfile;
}

export interface RegisterResult {
  user: UserProfile;
  companyName: string | null;
  message: string;
}

export interface PagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

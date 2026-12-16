export interface RoleBreakdown {
  role: string;
  count: number;
}

export interface AdminDashboardMetrics {
  totalUsers: number;
  activeUsers: number;
  deactivatedUsers: number;
  usersByRole: RoleBreakdown[];
}

export interface DashboardSummary {
  primaryRole: string;
  databaseStatus: string;
  activeSessionCount: number;
  serverTimeUtc: string;
  capabilities: string[];
  adminMetrics: AdminDashboardMetrics | null;
}

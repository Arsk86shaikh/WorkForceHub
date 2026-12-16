import { useQuery } from '@tanstack/react-query';
import {
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Database,
  FolderKanban,
  HardHat,
  KeyRound,
  ShieldCheck,
  UserCheck,
  Users,
  Wrench,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { APP_ROLES, ROLE_META, type AppRole } from '../../types/auth';
import { authApi } from '../auth/authApi';
import { useAuth } from '../auth/useAuth';

const ROLE_DASHBOARD_TITLE: Record<AppRole, { title: string; subtitle: string }> = {
  CompanyAdmin: {
    title: 'Company Admin Command Dashboard',
    subtitle: 'Organization governance, role provisioning, account lifecycle, and security oversight.',
  },
  ProjectManager: {
    title: 'Project Manager Operations Dashboard',
    subtitle: 'Project delivery scope, milestone readiness, member allocation, and task reviews.',
  },
  Supervisor: {
    title: 'Supervisor / Team Lead Field Dashboard',
    subtitle: 'Crew coordination, task distribution, progress tracking, and team attendance scope.',
  },
  Worker: {
    title: 'Worker / Employee Field Dashboard',
    subtitle: 'Your authorized project scope, assigned site tasks, attendance, and leave access.',
  },
  Client: {
    title: 'Client Project Visibility Portal',
    subtitle: 'Controlled access strictly to explicitly linked projects, milestones, and approved updates.',
  },
};

export function OverviewPage() {
  const { user, health, accessTokenExpiresAtUtc } = useAuth();
  const primaryRole = (user?.roles[0] ?? 'Worker') as AppRole;
  const roleMeta = ROLE_META[primaryRole] ?? ROLE_META.Worker;
  const roleCopy = ROLE_DASHBOARD_TITLE[primaryRole] ?? ROLE_DASHBOARD_TITLE.Worker;
  const isAdmin = user?.roles.includes('CompanyAdmin') ?? false;

  const summaryQuery = useQuery({
    queryKey: ['dashboard-summary', user?.id],
    queryFn: authApi.getDashboardSummary,
    enabled: Boolean(user),
  });

  const adminMetrics = summaryQuery.data?.adminMetrics ?? null;
  const chartData =
    adminMetrics?.usersByRole.map((entry) => ({
      role: ROLE_META[entry.role as AppRole]?.label ?? entry.role,
      count: entry.count,
    })) ?? [];

  return (
    <div className="space-y-6">
      <section className="bg-blueprint-grid rounded-2xl border border-slate-800 bg-slate-900 p-6 text-white shadow-sm sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/15 px-3 py-1 text-xs font-medium text-amber-300">
              {primaryRole === 'CompanyAdmin' && <ShieldCheck className="h-3.5 w-3.5" />}
              {primaryRole === 'ProjectManager' && <FolderKanban className="h-3.5 w-3.5" />}
              {primaryRole === 'Supervisor' && <HardHat className="h-3.5 w-3.5" />}
              {primaryRole === 'Worker' && <Wrench className="h-3.5 w-3.5" />}
              {primaryRole === 'Client' && <Building2 className="h-3.5 w-3.5" />}
              {roleMeta.label} View
            </div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {roleCopy.title}
            </h1>
            <p className="max-w-2xl text-sm text-slate-300">
              Signed in as <span className="font-semibold text-white">{user?.fullName}</span> —{' '}
              {roleCopy.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {isAdmin && (
              <Link
                to="/users"
                className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-amber-400"
              >
                <Users className="h-4 w-4" />
                Provision &amp; Manage Users
              </Link>
            )}
            <Link
              to="/security"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-100 transition hover:bg-slate-700"
            >
              <KeyRound className="h-4 w-4" />
              Password &amp; Sessions
            </Link>
          </div>
        </div>
      </section>

            {isAdmin && adminMetrics ? (
              <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                    <span>Total Workforce Accounts</span>
                    <Users className="h-4 w-4 text-amber-600" />
                  </div>
                  <div className="tabular-nums mt-2 text-2xl font-bold text-slate-900">
                    {adminMetrics.totalUsers}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">Live count from `workforce.asp_net_users`</p>
                </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                    <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                      <span>Active Accounts</span>
                      <UserCheck className="h-4 w-4 text-emerald-600" />
                    </div>
                    <div className="tabular-nums mt-2 text-2xl font-bold text-emerald-700">
                      {adminMetrics.activeUsers}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {adminMetrics.deactivatedUsers} deactivated
                    </p>
                  </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                      <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                        <span>Your Active Sessions</span>
                        <ShieldCheck className="h-4 w-4 text-sky-600" />
                      </div>
                      <div className="tabular-nums mt-2 text-2xl font-bold text-slate-900">
                        {summaryQuery.data?.activeSessionCount ?? 1}
                      </div>
                      <p className="mt-1 text-xs text-slate-500">Rotated SHA-256 refresh tokens</p>
                    </div>

                      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                        <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                          <span>Supabase PostgreSQL</span>
                          <Database className="h-4 w-4 text-amber-600" />
                        </div>
                        <div className="mt-2 flex items-center gap-2 text-xl font-bold text-slate-900">
                          <span
                            className={`h-2.5 w-2.5 rounded-full ${health?.database === 'connected' ? 'bg-emerald-500' : 'bg-amber-500'
                              }`}
                          />
                          {health?.database ?? summaryQuery.data?.databaseStatus ?? 'connected'}
                        </div>
                        <p className="mt-1 text-xs text-slate-500">EF Core `workforce` schema</p>
                      </div>
                  </section>
                  ) : (
                  <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                      <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                        <span>Assigned Role</span>
                        <ShieldCheck className="h-4 w-4 text-amber-600" />
                      </div>
                      <div className="mt-2 text-lg font-bold text-slate-900">{roleMeta.label}</div>
                      <p className="mt-1 text-xs text-slate-500">Enforced server-side via JWT claims</p>
                    </div>

                        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                            <span>Active Refresh Sessions</span>
                            <ClipboardCheck className="h-4 w-4 text-sky-600" />
                          </div>
                          <div className="tabular-nums mt-2 text-2xl font-bold text-slate-900">
                            {summaryQuery.data?.activeSessionCount ?? 1}
                          </div>
                          <p className="mt-1 text-xs text-slate-500">Revocable from Account Security</p>
                        </div>

                          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                              <span>Access Token Expiry</span>
                              <Clock className="h-4 w-4 text-amber-600" />
                            </div>
                            <div className="tabular-nums mt-2 text-lg font-bold text-slate-900">
                              {accessTokenExpiresAtUtc
                                ? new Date(accessTokenExpiresAtUtc).toLocaleTimeString()
                                : 'Active'}
                            </div>
                            <p className="mt-1 text-xs text-slate-500">Auto-refreshed silently via HttpOnly cookie</p>
                          </div>

                            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                                <span>Supabase Database</span>
                                <Database className="h-4 w-4 text-emerald-600" />
                              </div>
                              <div className="mt-2 text-lg font-bold text-emerald-700">
                                {health?.database ?? summaryQuery.data?.databaseStatus ?? 'connected'}
                              </div>
                              <p className="mt-1 text-xs text-slate-500">Resource-level authorization active</p>
                            </div>
                            </section>
      )}

                            <div className="grid gap-6 lg:grid-cols-12">
                              <section
                                className={`rounded-2xl border border-slate-200 bg-white p-6 shadow-xs ${isAdmin && chartData.length > 0 ? 'lg:col-span-6' : 'lg:col-span-12'
                                  }`}
                              >
                                <h2 className="text-base font-bold text-slate-900">
                                  Your Authorized Role Capabilities ({roleMeta.label})
                                </h2>
                                <p className="mt-1 text-xs text-slate-500">
                                  Returned dynamically by <code className="rounded bg-slate-100 px-1">GET /api/v1/dashboard/summary</code>.
                                </p>

                          <ul className="mt-4 space-y-2.5">
                            {(summaryQuery.data?.capabilities ?? [roleMeta.scope]).map((cap) => (
                              <li
                                key={cap}
                                className="flex items-start gap-2.5 rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700"
                              >
                                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                                <span>{cap}</span>
                              </li>
                            ))}
                          </ul>

                          {!isAdmin && (
                            <div className="mt-4 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-900">
                              <span className="font-semibold">Isolation policy:</span> Internal company user
                              counts and administrative directories are restricted strictly to{' '}
                              <code className="rounded bg-sky-100 px-1">CompanyAdmin</code>.
                            </div>
                          )}
                        </section>

                        {isAdmin && chartData.length > 0 && (
                          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-6">
                            <h2 className="text-base font-bold text-slate-900">Accounts by Workforce Role</h2>
                            <p className="mt-1 text-xs text-slate-500">
                              Live role distribution across Supabase `workforce.asp_net_user_roles`.
                            </p>
                            <div className="mt-4 h-56 w-full">
                              <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                                  <XAxis dataKey="role" tick={{ fontSize: 11, fill: '#475569' }} />
                                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                                  <Tooltip />
                                  <Bar dataKey="count" fill="#d97706" radius={[6, 6, 0, 0]} />
                                </BarChart>
                              </ResponsiveContainer>
                            </div>
                          </section>
                        )}
                      </div>

                      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                        <h2 className="text-base font-bold text-slate-900">
                          WorkForceHub Role Access Matrix
                        </h2>
                        <p className="mt-1 text-xs text-slate-500">
                          Every endpoint validates both role membership and project/resource ownership on the .NET server.
                        </p>

                        <div className="mt-4 divide-y divide-slate-100">
                          {APP_ROLES.map((role) => {
                            const meta = ROLE_META[role];
                            const isAssigned = user?.roles.includes(role) ?? false;
                            return (
                              <div
                                key={role}
                                className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
                              >
                                <div className="flex items-center gap-3">
                                  <span
                                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
                                  >
                                    {meta.label}
                                  </span>
                                  {isAssigned && (
                                    <span className="rounded bg-slate-900 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-300">
                                      Active Session
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-slate-600 sm:max-w-xl sm:text-right">{meta.scope}</p>
                              </div>
                            );
                          })}
                        </div>
                      </section>
                    </div>
                    );
}

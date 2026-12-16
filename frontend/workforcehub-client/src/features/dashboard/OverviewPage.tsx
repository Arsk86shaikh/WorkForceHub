import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  FolderKanban,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge, type BadgeVariant } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { ErrorState, LoadingState } from '../../components/ui/StateViews';
import {
  ATTENDANCE_ANALYTICS,
  RECENT_ACTIVITY,
  SAMPLE_PROJECTS,
  SAMPLE_TASKS,
  SAMPLE_WORKERS,
  TASK_COMPLETION_WEEKLY,
  type ProjectStatus,
} from '../../data/workforceSampleData';
import { ROLE_META, type AppRole } from '../../types/auth';
import { parseApiError } from '../../utils/errorParser';
import { authApi } from '../auth/authApi';
import { useAuth } from '../auth/useAuth';

  const PROJECT_STATUS_BADGE: Record<ProjectStatus, BadgeVariant> = {
    Active: 'teal',
    Planning: 'info',
    'On Hold': 'warning',
    Completed: 'success',
  };

export function OverviewPage() {
  const { user } = useAuth();
  const primaryRole = (user?.roles[0] ?? 'Worker') as AppRole;
  const roleMeta = ROLE_META[primaryRole] ?? ROLE_META.Worker;
  const isAdmin = user?.roles.includes('CompanyAdmin') ?? false;
  const isClient = primaryRole === 'Client';

  const summaryQuery = useQuery({
    queryKey: ['dashboard-summary', user?.id],
    queryFn: authApi.getDashboardSummary,
    enabled: Boolean(user),
  });

  const activeProjects = SAMPLE_PROJECTS.filter((p) => p.status === 'Active');
  const visibleProjects = isClient ? activeProjects.slice(0, 2) : activeProjects;
  const completedTasks = SAMPLE_TASKS.filter((t) => t.status === 'Completed').length;
  const taskCompletionPct = Math.round((completedTasks / SAMPLE_TASKS.length) * 100);
  const onSiteCount = SAMPLE_WORKERS.filter(
    (w) => w.availability === 'On Site' || w.availability === 'Assigned',
  ).length;
  const upcomingDeadlines = SAMPLE_TASKS.filter((t) => t.status !== 'Completed')
    .slice()
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const adminMetrics = summaryQuery.data?.adminMetrics ?? null;

  return (
    <div className="space-y-6">
            <PageHeader
              title={`${roleMeta.label} Dashboard`}
              description={`Signed in as ${user?.fullName ?? 'Member'} — ${roleMeta.scope}`}
              actions={
                <>
                  {isAdmin && (
                      <Link to="/users">
                        <Button variant="primary" size="sm">
                          <Users className="h-3.5 w-3.5" />
                          Manage User Accounts
                        </Button>
                      </Link>
            )}
                        <Link to="/projects">
                          <Button variant="secondary" size="sm">
                            View Projects
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Button>
                        </Link>
          </>
              }
            />

            {summaryQuery.isLoading ? (
              <LoadingState message="Loading live session and role summary..." />
            ) : summaryQuery.isError ? (
              <ErrorState
                title="Could not fetch live summary"
                message={parseApiError(summaryQuery.error).detail}
                onRetry={() => void summaryQuery.refetch()}
              />
            ) : null}

            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label={isClient ? 'Linked Projects' : 'Active Projects'}
                value={visibleProjects.length}
                helper={isClient ? 'Explicitly shared with your client org' : 'Across civil, power & structural sites'}
                icon={<FolderKanban className="h-4 w-4" />}
                trend="On Track"
                trendTone="positive"
              />

              {isAdmin && adminMetrics ? (
                <StatCard
                  label="Supabase User Accounts"
                  value={adminMetrics.totalUsers}
                  helper={`${adminMetrics.activeUsers} active · ${adminMetrics.deactivatedUsers} deactivated`}
                  icon={<ShieldCheck className="h-4 w-4" />}
                  trend="Live DB"
                  trendTone="positive"
                />
              ) : (
                <StatCard
                  label={isClient ? 'Shared Milestones' : 'Assigned Workforce'}
                  value={isClient ? 6 : `${onSiteCount}/${SAMPLE_WORKERS.length}`}
                  helper={isClient ? '2 completing this month' : 'Active on-site & allocated staff'}
                  icon={<Users className="h-4 w-4" />}
                  trend={isClient ? 'Current' : '88% Utilized'}
                  trendTone="neutral"
                />
              )}

              <StatCard
                label="Task Completion"
                value={`${taskCompletionPct}%`}
                helper={`${completedTasks} of ${SAMPLE_TASKS.length} tracked field tasks`}
                icon={<ClipboardCheck className="h-4 w-4" />}
                trend="1 Overdue"
                trendTone="warning"
              />

              <StatCard
                label={isClient ? 'Active Sessions' : 'Attendance Rate'}
                value={isClient ? summaryQuery.data?.activeSessionCount ?? 1 : '94.2%'}
                helper={
                  isClient
                    ? 'Rotated JWT / refresh sessions'
                    : `${summaryQuery.data?.activeSessionCount ?? 1} active auth session(s)`
                }
                icon={<CheckCircle2 className="h-4 w-4" />}
                trend="Verified"
                trendTone="positive"
              />
            </section>

                    <section className="grid gap-6 lg:grid-cols-12">
                      <Card className="lg:col-span-7">
                        <CardHeader
                          title={isClient ? 'Shared Client Projects' : 'Active Projects'}
                          description="Current status, lead manager, and completion progress"
                          action={
                            <Link
                              to="/projects"
                              className="text-xs font-medium text-[#0D9488] hover:text-[#0F766E]"
                            >
                              Open Projects →
                            </Link>
                          }
                        />
                        <div className="divide-y divide-[#E2E8F0]">
                          {visibleProjects.map((project) => (
                            <div key={project.id} className="px-5 py-3.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <span className="tabular-nums text-xs font-semibold text-[#0D9488]">
                                    {project.code}
                                  </span>
                                  <h3 className="text-sm font-semibold text-[#172B4D]">{project.name}</h3>
                                  <p className="text-xs text-[#64748B]">
                                    {project.client} · PM: {project.manager} · {project.location}
                                  </p>
                                </div>
                                  <Badge variant={PROJECT_STATUS_BADGE[project.status]} dot>
                                    {project.status}
                                  </Badge>
                                </div>
                                <div className="mt-3 flex items-center gap-3">
                                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#F8FAFC] ring-1 ring-[#E2E8F0]">
                                    <div
                                      className="h-full rounded-full bg-[#0D9488]"
                                      style={{ width: `${project.progress}%` }}
                                    />
                                  </div>
                                  <span className="tabular-nums text-xs font-semibold text-[#172B4D]">
                                    {project.progress}%
                                  </span>
                                </div>
                              </div>
            ))}
                            </div>
        </Card>

                          <Card className="lg:col-span-5">
                            <CardHeader
                              title="Workforce Overview"
                              description={
                                isAdmin && adminMetrics
                                  ? 'Live Identity role counts + site availability'
                                  : 'Current crew distribution across site operations'
                              }
                              action={
                                !isClient && (
                                  <Link
                                    to="/workforce"
                                    className="text-xs font-medium text-[#0D9488] hover:text-[#0F766E]"
                                  >
                                    Directory →
                                  </Link>
                                )
                              }
                            />
                            <div className="space-y-3 p-5">
                              {isAdmin && adminMetrics ? (
                                <div className="space-y-2 border-b border-[#E2E8F0] pb-4">
                                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                                    Live Supabase Accounts by Role
                                  </div>
                                  <div className="grid grid-cols-2 gap-2">
                                    {adminMetrics.usersByRole.map((item) => (
                    <div
                      key={item.role}
                      className="flex items-center justify-between rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs"
                    >
                      <span className="text-[#64748B]">
                        {ROLE_META[item.role as AppRole]?.label ?? item.role}
                      </span>
                      <span className="tabular-nums font-semibold text-[#172B4D]">
                        {item.count}
                      </span>
                    </div>
                  ))}
                                </div>
              </div>
            ) : null}

                              <div className="space-y-2.5">
                                {(['On Site', 'Assigned', 'Available', 'On Leave'] as const).map((status) => {
                                  const count = SAMPLE_WORKERS.filter((w) => w.availability === status).length;
                                  const pct = Math.round((count / SAMPLE_WORKERS.length) * 100);
                                  return (
                                    <div key={status}>
                                      <div className="flex justify-between text-xs">
                                        <span className="font-medium text-[#172B4D]">{status}</span>
                                        <span className="tabular-nums text-[#64748B]">
                                          {count} workers ({pct}%)
                                        </span>
                                      </div>
                                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#F8FAFC] ring-1 ring-[#E2E8F0]">
                                      <div
                                        className={`h-full rounded-full ${status === 'On Leave' ? 'bg-amber-500' : 'bg-[#142D4E]'
                                          }`}
                                        style={{ width: `${pct}%` }}
                                      />
                                    </div>
                                  </div>
                                  );
              })}
                              </div>
                            </div>
                          </Card>
                        </section>

                        {!isClient && (
        <section className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader
              title="Task Completion Metrics"
              description="Planned vs completed field deliverables by week"
            />
            <div className="h-64 p-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={TASK_COMPLETION_WEEKLY} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="week" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="planned" name="Planned" fill="#142D4E" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="completed" name="Completed" fill="#0D9488" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Attendance Analytics"
              description="Site crew check-ins, office attendance, and approved leave"
            />
            <div className="h-64 p-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ATTENDANCE_ANALYTICS} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="onSite" name="On Site" fill="#0D9488" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="present" name="Office / Yard" fill="#142D4E" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="onLeave" name="On Leave" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </section>
      )}

                        <section className="grid gap-6 lg:grid-cols-12">
                          <Card className="lg:col-span-6">
                            <CardHeader
                              title="Recent Activity"
                              description="Operational updates and security events"
                              action={<Activity className="h-4 w-4 text-[#64748B]" />}
                            />
                            <div className="divide-y divide-[#E2E8F0]">
                              {RECENT_ACTIVITY.map((item) => (
                                <div key={item.id} className="flex items-start justify-between gap-3 px-5 py-3 text-xs">
                                  <div>
                                    <span className="font-semibold text-[#172B4D]">{item.actor}</span>{' '}
                                    <span className="text-[#64748B]">{item.action}</span>{' '}
                                    <span className="font-medium text-[#0D9488]">{item.target}</span>
                                  </div>
                                  <span className="shrink-0 text-[11px] text-[#64748B]">{item.time}</span>
                                </div>
                              ))}
                            </div>
                          </Card>

                  <Card className="lg:col-span-6">
                    <CardHeader
                      title="Upcoming Deadlines"
                      description="Prioritized deliverables and overdue alerts"
                      action={<CalendarClock className="h-4 w-4 text-[#64748B]" />}
                    />
                    <div className="divide-y divide-[#E2E8F0]">
                      {upcomingDeadlines.map((task) => (
                        <div key={task.id} className="flex items-center justify-between gap-3 px-5 py-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="tabular-nums text-xs font-semibold text-[#64748B]">
                                {task.code}
                              </span>
                              <span className="truncate text-xs font-semibold text-[#172B4D]">
                                {task.title}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-[#64748B]">
                              {task.projectCode} · {task.assignee}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="tabular-nums text-xs text-[#64748B]">{task.dueDate}</span>
                            {task.isOverdue ? (
                              <Badge variant="danger">Overdue</Badge>
                            ) : (
                              <Badge variant="info">{task.status}</Badge>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </Card>
              </section>
    </div>
          );
}

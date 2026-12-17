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
  SAMPLE_TASKS,
  SAMPLE_WORKERS,
  TASK_COMPLETION_WEEKLY,
} from '../../data/workforceSampleData';
import { ROLE_META, type AppRole } from '../../types/auth';
import type { ProjectStatus } from '../../types/projects';
import { parseApiError } from '../../utils/errorParser';
import { authApi } from '../auth/authApi';
import { useAuth } from '../auth/useAuth';
import { projectsApi } from '../projects/projectsApi';

const PROJECT_STATUS_BADGE: Record<ProjectStatus, { label: string; variant: BadgeVariant }> = {
  Planning: { label: 'Planning', variant: 'info' },
  Active: { label: 'Active', variant: 'teal' },
  OnHold: { label: 'On Hold', variant: 'warning' },
  Completed: { label: 'Completed', variant: 'success' },
  Cancelled: { label: 'Cancelled', variant: 'danger' },
  Archived: { label: 'Archived', variant: 'neutral' },
};

  interface OverviewPageProps {
    roleView?: AppRole;
  }

  export function OverviewPage({ roleView }: OverviewPageProps) {
    const { user } = useAuth();
    const primaryRole = roleView ?? ((user?.roles[0] ?? 'Worker') as AppRole);
    const roleMeta = ROLE_META[primaryRole] ?? ROLE_META.Worker;
    const isAdmin = primaryRole === 'CompanyAdmin';
    const isManager = primaryRole === 'ProjectManager';
    const isSupervisor = primaryRole === 'Supervisor';
    const isWorker = primaryRole === 'Worker';
    const isClient = primaryRole === 'Client';

    const summaryQuery = useQuery({
      queryKey: ['dashboard-summary', user?.id, primaryRole],
      queryFn: authApi.getDashboardSummary,
      enabled: Boolean(user),
    });

    const projectsQuery = useQuery({
      queryKey: ['dashboard-projects', user?.id, primaryRole],
      queryFn: () => projectsApi.listProjects({ page: 1, pageSize: 10 }),
      enabled: Boolean(user),
    });

    const allProjects = projectsQuery.data?.items ?? [];
    const activeProjects = allProjects.filter(
      (p) => p.status === 'Active' || p.status === 'Planning',
    );
    const visibleProjects = (isClient || isWorker ? activeProjects : allProjects).slice(0, 4);
    const sharedMilestoneCount = allProjects.reduce((sum, p) => sum + p.milestoneCount, 0);
    const completedMilestoneCount = allProjects.reduce(
      (sum, p) => sum + p.completedMilestoneCount,
      0,
    );
    const milestonePct =
      sharedMilestoneCount > 0
        ? Math.round((completedMilestoneCount / sharedMilestoneCount) * 100)
        : 0;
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
            {isManager && (
              <Link to="/tasks">
                <Button variant="primary" size="sm">
                  <ClipboardCheck className="h-3.5 w-3.5" />
                  Open Task Board
                </Button>
              </Link>
            )}
            {isSupervisor && (
              <Link to="/attendance">
                <Button variant="primary" size="sm">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Daily Attendance
                </Button>
              </Link>
            )}
            {isWorker && (
              <Link to="/tasks">
                <Button variant="primary" size="sm">
                  <ClipboardCheck className="h-3.5 w-3.5" />
                  My Assigned Tasks
                </Button>
              </Link>
            )}
            {isClient && (
              <Link to="/reports">
                <Button variant="primary" size="sm">
                  <FolderKanban className="h-3.5 w-3.5" />
                  View Client Reports
                </Button>
              </Link>
            )}
            <Link to={isWorker ? '/attendance' : '/projects'}>
              <Button variant="secondary" size="sm">
                {isWorker ? 'Shift Check-In' : 'View Projects'}
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </>
        }
      />

              {summaryQuery.isLoading ? (
                <LoadingState message="Loading workspace summary..." />
              ) : summaryQuery.isError ? (
                <ErrorState
                  title="Could not load workspace summary"
                  message={parseApiError(summaryQuery.error).detail}
                  onRetry={() => void summaryQuery.refetch()}
                />
              ) : null}

                <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <StatCard
                    label={isClient ? 'Shared Projects' : isWorker ? 'Assigned Sites' : 'Active Projects'}
                    value={visibleProjects.length}
                    helper={
                      isClient
                        ? 'Shared with your client organization'
                        : isWorker
                          ? 'Active construction zones assigned'
                          : 'Across civil, power & structural sites'
                    }
                    icon={<FolderKanban className="h-4 w-4" />}
                    trend="On Track"
                    trendTone="positive"
                  />

                  {isAdmin && adminMetrics ? (
                    <StatCard
                      label="Company User Accounts"
                      value={adminMetrics.totalUsers}
                      helper={`${adminMetrics.activeUsers} active · ${adminMetrics.deactivatedUsers} deactivated`}
                      icon={<ShieldCheck className="h-4 w-4" />}
                      trend="Active"
                      trendTone="positive"
                    />
                  ) : isWorker ? (
                    <StatCard
                      label="Open Shift Tasks"
                      value={upcomingDeadlines.length}
                      helper="Pending & in-progress deliverables"
                      icon={<ClipboardCheck className="h-4 w-4" />}
                      trend="Scheduled"
                      trendTone="neutral"
                    />
                  ) : (
                    <StatCard
                      label={isClient ? 'Shared Milestones' : 'Assigned Workforce'}
                      value={isClient ? sharedMilestoneCount : `${onSiteCount}/${SAMPLE_WORKERS.length}`}
                      helper={
                        isClient
                          ? `${completedMilestoneCount} milestone(s) completed`
                          : 'Active on-site & allocated staff'
                      }
                      icon={<Users className="h-4 w-4" />}
                      trend={isClient ? 'Current' : '88% Utilized'}
                      trendTone="neutral"
                    />
                  )}

                  <StatCard
                    label={isClient ? 'Milestone Completion' : isWorker ? 'Today Check-In' : 'Task Completion'}
                    value={isWorker ? 'Clocked In' : isClient ? `${milestonePct}%` : `${taskCompletionPct}%`}
                    helper={
                      isClient
                        ? 'Approved project deliverable progress'
                        : isWorker
                          ? '08:00 AM · North Substation'
                          : `${completedTasks} of ${SAMPLE_TASKS.length} tracked field tasks`
                    }
                    icon={<ClipboardCheck className="h-4 w-4" />}
                    trend={isWorker ? 'On Time' : isClient ? 'On Schedule' : '1 Overdue'}
                    trendTone={isWorker || isClient ? 'positive' : 'warning'}
                  />

                <StatCard
                  label={isClient ? 'Active Sessions' : 'Attendance Rate'}
                  value={isClient ? summaryQuery.data?.activeSessionCount ?? 1 : '94.2%'}
                  helper={
                    isClient
                      ? 'Verified portal sessions'
                      : `${summaryQuery.data?.activeSessionCount ?? 1} signed-in device session(s)`
                  }
                  icon={<CheckCircle2 className="h-4 w-4" />}
                  trend="Verified"
                  trendTone="positive"
                />
              </section>

      <section className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader
            title={
              isClient
                ? 'Shared Client Projects'
                : isWorker
                  ? 'Assigned Project Sites'
                  : isSupervisor
                    ? 'Active Site Operations'
                    : 'Active Projects'
            }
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
            {projectsQuery.isLoading ? (
              <div className="p-5 text-xs text-[#64748B]">Loading projects...</div>
            ) : visibleProjects.length === 0 ? (
              <div className="p-5 text-xs text-[#64748B]">
                No authorized projects yet. Open <Link to="/projects" className="font-medium text-[#0D9488] hover:underline">Projects</Link> to create or review project assignments.
              </div>
            ) : (
              visibleProjects.map((project) => {
                const statusMeta = PROJECT_STATUS_BADGE[project.status];
                return (
                  <div key={project.id} className="px-5 py-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="tabular-nums text-xs font-semibold text-[#0D9488]">
                          {project.projectCode}
                        </span>
                        <h3 className="text-sm font-semibold text-[#172B4D]">{project.name}</h3>
                        <p className="text-xs text-[#64748B]">
                          {project.clientName ?? 'Internal'} · PM: {project.managerName ?? 'Unassigned'} · {project.location ?? 'Site TBD'}
                        </p>
                      </div>
                      <Badge variant={statusMeta.variant} dot>
                        {statusMeta.label}
                      </Badge>
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#F8FAFC] ring-1 ring-[#E2E8F0]">
                        <div
                          className="h-full rounded-full bg-[#0D9488]"
                          style={{ width: `${project.progressPercent}%` }}
                        />
                      </div>
                      <span className="tabular-nums text-xs font-semibold text-[#172B4D]">
                        {project.progressPercent}%
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </Card>

        {isWorker ? (
          <Card className="lg:col-span-5">
            <CardHeader
              title="Task Queue Breakdown"
              description="Current work items across workflow stages"
              action={
                <Link
                  to="/tasks"
                  className="text-xs font-medium text-[#0D9488] hover:text-[#0F766E]"
                >
                  Task Board →
                </Link>
              }
            />
            <div className="space-y-3 p-5">
              {(['Pending', 'In Progress', 'Review', 'Completed'] as const).map((status) => {
                const count = SAMPLE_TASKS.filter((t) => t.status === status).length;
                const pct = Math.round((count / SAMPLE_TASKS.length) * 100);
                return (
                  <div key={status}>
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-[#172B4D]">{status}</span>
                      <span className="tabular-nums text-[#64748B]">
                        {count} tasks ({pct}%)
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#F8FAFC] ring-1 ring-[#E2E8F0]">
                      <div
                        className={`h-full rounded-full ${
                          status === 'Completed' ? 'bg-[#0D9488]' : 'bg-[#142D4E]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        ) : isClient ? (
          <Card className="lg:col-span-5">
            <CardHeader
              title="Milestone Delivery Status"
              description="Shared phase verification across contracted works"
              action={
                <Link
                  to="/reports"
                  className="text-xs font-medium text-[#0D9488] hover:text-[#0F766E]"
                >
                  Reports →
                </Link>
              }
            />
            <div className="space-y-3 p-5">
              {[
                { label: 'Foundation & Structural Works', pct: 86 },
                { label: 'Electrical Substation Fit-Out', pct: 72 },
                { label: 'Safety & Quality Sign-Offs', pct: 91 },
                { label: 'Final Commissioning Docs', pct: 54 },
              ].map((milestone) => (
                <div key={milestone.label}>
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-[#172B4D]">{milestone.label}</span>
                    <span className="tabular-nums text-[#64748B]">{milestone.pct}%</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#F8FAFC] ring-1 ring-[#E2E8F0]">
                    <div
                      className="h-full rounded-full bg-[#0D9488]"
                      style={{ width: `${milestone.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        ) : (
          <Card className="lg:col-span-5">
            <CardHeader
              title="Workforce Overview"
              description={
                isAdmin && adminMetrics
                  ? 'Role distribution & active site availability'
                  : 'Current crew distribution across site operations'
              }
              action={
                <Link
                  to="/workforce"
                  className="text-xs font-medium text-[#0D9488] hover:text-[#0F766E]"
                >
                  Directory →
                </Link>
              }
            />
            <div className="space-y-3 p-5">
              {isAdmin && adminMetrics ? (
                <div className="space-y-2 border-b border-[#E2E8F0] pb-4">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                    Company Accounts by Role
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
                          className={`h-full rounded-full ${
                            status === 'On Leave' ? 'bg-amber-500' : 'bg-[#142D4E]'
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
        )}
      </section>

      {!isClient && !isWorker && (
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
            description="Operational updates across active sites and teams"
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
            title={isClient ? 'Upcoming Milestones' : 'Upcoming Deadlines'}
            description="Prioritized deliverables and schedule alerts"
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

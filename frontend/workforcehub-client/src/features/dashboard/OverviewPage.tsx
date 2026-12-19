import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  ArrowRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  FolderKanban,
  ShieldCheck,
  Users,
  UsersRound,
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
import { useTheme } from '../../app/appPreferences';
import { Badge, type BadgeVariant } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { ROLE_META, type AppRole } from '../../types/auth';
import type { ProjectStatus } from '../../types/projects';
import type { AvailabilityStatus } from '../../types/workforce';
import { parseApiError } from '../../utils/errorParser';
import { authApi } from '../auth/authApi';
import { useAuth } from '../auth/useAuth';
import { workforceApi } from '../employees/workforceApi';
import { projectsApi } from '../projects/projectsApi';

const PROJECT_STATUS_BADGE: Record<ProjectStatus, { label: string; variant: BadgeVariant }> = {
  Planning: { label: 'Planning', variant: 'info' },
  Active: { label: 'Active', variant: 'teal' },
  OnHold: { label: 'On Hold', variant: 'warning' },
  Completed: { label: 'Completed', variant: 'success' },
  Cancelled: { label: 'Cancelled', variant: 'danger' },
  Archived: { label: 'Archived', variant: 'neutral' },
};

const AVAILABILITY_META: { key: AvailabilityStatus; label: string; barClass: string }[] = [
  { key: 'OnSite', label: 'On Site', barClass: 'bg-[#0D9488]' },
  { key: 'Assigned', label: 'Assigned', barClass: 'bg-[#142D4E] dark:bg-sky-400' },
  { key: 'Available', label: 'Available', barClass: 'bg-sky-600' },
  { key: 'OnLeave', label: 'On Leave', barClass: 'bg-amber-500' },
  { key: 'Unavailable', label: 'Unavailable', barClass: 'bg-slate-400' },
];

interface OverviewPageProps {
  roleView?: AppRole;
}

export function OverviewPage({ roleView }: OverviewPageProps) {
  const { user } = useAuth();
  const { isDark } = useTheme();
  const gridStroke = isDark ? '#24344F' : '#E2E8F0';
  const tickFill = isDark ? '#A0AEC0' : '#64748B';
  const tooltipStyle = isDark
    ? {
        backgroundColor: '#0F172A',
        border: '1px solid #334155',
        borderRadius: '10px',
        color: '#F1F5F9',
        fontSize: '12px',
      }
    : {
        borderRadius: '10px',
        border: '1px solid #E2E8F0',
        fontSize: '12px',
      };
  const cursorFill = isDark ? 'rgba(148, 163, 184, 0.12)' : 'rgba(226, 232, 240, 0.45)';
  const primaryRole = roleView ?? ((user?.roles[0] ?? 'Worker') as AppRole);
  const roleMeta = ROLE_META[primaryRole] ?? ROLE_META.Worker;
  const isAdmin = primaryRole === 'CompanyAdmin';
  const isManager = primaryRole === 'ProjectManager';
  const isSupervisor = primaryRole === 'Supervisor';
  const isWorker = primaryRole === 'Worker';
  const isClient = primaryRole === 'Client';
  const canReadDirectory = isAdmin || isManager || isSupervisor;

  const summaryQuery = useQuery({
    queryKey: ['dashboard-summary', user?.id, primaryRole],
    queryFn: authApi.getDashboardSummary,
    enabled: Boolean(user),
  });

  const companyQuery = useQuery({
    queryKey: ['workforce', 'company'],
    queryFn: workforceApi.getCompany,
    enabled: Boolean(user) && !isClient,
    retry: false,
  });

  const departmentsQuery = useQuery({
    queryKey: ['workforce', 'departments', 'dashboard'],
    queryFn: () => workforceApi.listDepartments(false),
    enabled: Boolean(user) && !isClient,
    retry: false,
  });

  const employeesQuery = useQuery({
    queryKey: ['workforce', 'employees', 'dashboard'],
    queryFn: () => workforceApi.listEmployees({ page: 1, pageSize: 100 }),
    enabled: Boolean(user) && canReadDirectory,
    retry: false,
  });

  const teamsQuery = useQuery({
    queryKey: ['workforce', 'teams', 'dashboard'],
    queryFn: () => workforceApi.listTeams(false),
    enabled: Boolean(user) && canReadDirectory,
    retry: false,
  });

  const projectsQuery = useQuery({
    queryKey: ['dashboard-projects', user?.id, primaryRole],
    queryFn: () => projectsApi.listProjects({ page: 1, pageSize: 20 }),
    enabled: Boolean(user),
  });

  const company = companyQuery.data ?? null;
  const departments = departmentsQuery.data ?? [];
  const employees = employeesQuery.data?.items ?? [];
  const totalEmployees = employeesQuery.data?.totalCount ?? employees.length;
  const teams = teamsQuery.data ?? [];
  const allProjects = projectsQuery.data?.items ?? [];

  const activeProjects = allProjects.filter(
    (p) => p.status === 'Active' || p.status === 'Planning',
  );
  const visibleProjects = (isClient || isWorker ? activeProjects : allProjects).slice(0, 5);

  const connectedMembersCount = teams.reduce(
    (sum, t) => sum + t.members.filter((m) => m.isActive).length,
    0,
  );

  const sharedMilestoneCount = allProjects.reduce((sum, p) => sum + p.milestoneCount, 0);
  const completedMilestoneCount = allProjects.reduce(
    (sum, p) => sum + p.completedMilestoneCount,
    0,
  );
  const milestonePct =
    sharedMilestoneCount > 0
      ? Math.round((completedMilestoneCount / sharedMilestoneCount) * 100)
      : 0;

  const teamCapacityChart = teams.slice(0, 8).map((team) => ({
    name: team.name.length > 16 ? `${team.name.slice(0, 15)}…` : team.name,
    connectedMembers: team.members.filter((m) => m.isActive).length,
  }));

  const projectProgressChart = allProjects.slice(0, 8).map((project) => ({
    code: project.projectCode,
    progress: project.progressPercent,
    members: project.activeMemberCount,
  }));

  const upcomingTargetDates = allProjects
    .filter(
      (p) =>
        Boolean(p.endDate) &&
        p.status !== 'Completed' &&
        p.status !== 'Cancelled' &&
        p.status !== 'Archived',
    )
    .slice()
    .sort((a, b) => (a.endDate ?? '').localeCompare(b.endDate ?? ''))
    .slice(0, 5);

  const recentRecords = [
    ...(company
      ? [
          {
            id: `company-${company.id}`,
            title: company.name,
            subtitle: `Organization profile · ${company.timezone} · ${company.currency}`,
            updatedAtUtc: company.updatedAtUtc,
            badge: 'Organization',
          },
        ]
      : []),
    ...teams.map((t) => ({
      id: `team-${t.id}`,
      title: t.name,
      subtitle: `${t.departmentName ?? 'No department'} · ${t.activeMemberCount} connected member(s)`,
      updatedAtUtc: t.updatedAtUtc,
      badge: 'Team',
    })),
    ...allProjects.map((p) => ({
      id: `prj-${p.id}`,
      title: `${p.projectCode} · ${p.name}`,
      subtitle: `${p.status} · PM: ${p.managerName ?? 'Unassigned'}`,
      updatedAtUtc: p.updatedAtUtc,
      badge: 'Project',
    })),
  ]
    .sort((a, b) => b.updatedAtUtc.localeCompare(a.updatedAtUtc))
    .slice(0, 6);

  const adminMetrics = summaryQuery.data?.adminMetrics ?? null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${roleMeta.label} Dashboard`}
        description={`Signed in as ${user?.fullName ?? 'Member'} — ${roleMeta.scope}`}
        actions={
          <>
            {isAdmin && (
              <>
                <Link to="/teams">
                  <Button variant="primary" size="sm">
                    <UsersRound className="h-3.5 w-3.5" />
                    Manage Teams &amp; Connections
                  </Button>
                </Link>
                <Link to="/users">
                  <Button variant="secondary" size="sm">
                    <Users className="h-3.5 w-3.5" />
                    User Accounts
                  </Button>
                </Link>
              </>
            )}
            {isManager && (
              <Link to="/teams">
                <Button variant="primary" size="sm">
                  <UsersRound className="h-3.5 w-3.5" />
                  Teams &amp; Assignments
                </Button>
              </Link>
            )}
            {isSupervisor && (
              <Link to="/teams">
                <Button variant="primary" size="sm">
                  <UsersRound className="h-3.5 w-3.5" />
                  Connected Crews
                </Button>
              </Link>
            )}
            {isWorker && (
              <Link to="/tasks">
                <Button variant="primary" size="sm">
                  <ClipboardCheck className="h-3.5 w-3.5" />
                  My Tasks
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
            <Link to={isWorker ? '/projects' : isAdmin ? '/settings' : '/projects'}>
              <Button variant="secondary" size="sm">
                {isAdmin ? 'Company Settings' : 'View Projects'}
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </>
        }
      />

      {summaryQuery.isLoading ? (
        <LoadingState message="Loading live workspace metrics..." />
      ) : summaryQuery.isError ? (
        <ErrorState
          title="Could not load workspace summary"
          message={parseApiError(summaryQuery.error).detail}
          onRetry={() => void summaryQuery.refetch()}
        />
      ) : null}

      {!isClient && (
        <Card className="border-[#E2E8F0] bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#142D4E] text-white">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-bold text-[#172B4D]">
                    {companyQuery.isLoading
                      ? 'Loading company organization...'
                      : company?.name ?? 'Organization Pending Setup'}
                  </h2>
                  <Badge variant="teal">Live Organization</Badge>
                </div>
                <p className="mt-1 text-xs text-[#64748B]">
                  {company
                    ? `${company.primaryLocation ?? 'Primary site location not set'} · ${company.timezone} · Currency: ${company.currency}${company.contactEmail ? ` · ${company.contactEmail}` : ''}`
                    : 'Configure your company profile, departments, and location details.'}
                </p>
                {company?.registrationDetails && (
                  <p className="mt-1 text-[11px] text-[#64748B]">
                    Registration: {company.registrationDetails}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isAdmin && (
                <Link to="/settings">
                  <Button variant="secondary" size="sm">
                    Edit Organization
                  </Button>
                </Link>
              )}
              {canReadDirectory && (
                <Link to="/workforce">
                  <Button variant="secondary" size="sm">
                    Workforce &amp; Departments
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </Card>
      )}

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label={isClient ? 'Shared Projects' : isWorker ? 'Authorized Projects' : 'Projects'}
          value={allProjects.length}
          helper={
            isClient
              ? 'Linked to your client organization'
              : `${activeProjects.length} active or planning`
          }
          icon={<FolderKanban className="h-4 w-4" />}
          trend={allProjects.length > 0 ? `${activeProjects.length} Open` : 'None yet'}
          trendTone={allProjects.length > 0 ? 'positive' : 'neutral'}
        />

        {isAdmin && adminMetrics ? (
          <StatCard
            label="Company User Accounts"
            value={adminMetrics.totalUsers}
            helper={`${adminMetrics.activeUsers} active · ${adminMetrics.deactivatedUsers} deactivated`}
            icon={<ShieldCheck className="h-4 w-4" />}
            trend={`${adminMetrics.activeUsers} Active`}
            trendTone="positive"
          />
        ) : canReadDirectory ? (
          <StatCard
            label="Workforce Directory"
            value={totalEmployees}
            helper={`Across ${departments.length} active department(s)`}
            icon={<Users className="h-4 w-4" />}
            trend={totalEmployees > 0 ? 'Live Roster' : 'Empty'}
            trendTone={totalEmployees > 0 ? 'positive' : 'neutral'}
          />
        ) : isWorker ? (
          <StatCard
            label="Departments"
            value={departments.length}
            helper={company?.name ?? 'Organization structure'}
            icon={<Building2 className="h-4 w-4" />}
            trend="Live"
            trendTone="neutral"
          />
        ) : (
          <StatCard
            label="Shared Milestones"
            value={sharedMilestoneCount}
            helper={`${completedMilestoneCount} milestone(s) completed`}
            icon={<ClipboardCheck className="h-4 w-4" />}
            trend="Tracked"
            trendTone="neutral"
          />
        )}

        {canReadDirectory ? (
          <StatCard
            label="Teams &amp; Connections"
            value={teams.length}
            helper={`${connectedMembersCount} active connected team member(s)`}
            icon={<UsersRound className="h-4 w-4" />}
            trend={teams.length > 0 ? `${connectedMembersCount} Linked` : 'None yet'}
            trendTone={teams.length > 0 ? 'positive' : 'neutral'}
          />
        ) : isClient ? (
          <StatCard
            label="Milestone Completion"
            value={`${milestonePct}%`}
            helper={`${completedMilestoneCount} of ${sharedMilestoneCount} shared milestones`}
            icon={<CheckCircle2 className="h-4 w-4" />}
            trend={sharedMilestoneCount > 0 ? 'Verified' : 'Pending'}
            trendTone={milestonePct > 0 ? 'positive' : 'neutral'}
          />
        ) : (
          <StatCard
            label="Milestone Completion"
            value={`${milestonePct}%`}
            helper={`${completedMilestoneCount} of ${sharedMilestoneCount} project milestones`}
            icon={<CheckCircle2 className="h-4 w-4" />}
            trend="Live"
            trendTone="neutral"
          />
        )}

        {canReadDirectory ? (
          <StatCard
            label="Departments"
            value={departments.length}
            helper={
              isAdmin
                ? `${totalEmployees} employees · ${summaryQuery.data?.activeSessionCount ?? 1} session(s)`
                : `${totalEmployees} active personnel`
            }
            icon={<Building2 className="h-4 w-4" />}
            trend={`${summaryQuery.data?.activeSessionCount ?? 1} Session`}
            trendTone="neutral"
          />
        ) : (
          <StatCard
            label="Active Sessions"
            value={summaryQuery.data?.activeSessionCount ?? 1}
            helper="Verified JWT refresh sessions"
            icon={<CheckCircle2 className="h-4 w-4" />}
            trend="Active"
            trendTone="positive"
          />
        )}
      </section>

      {canReadDirectory && (
        <section>
          <Card>
            <CardHeader
              title="Teams &amp; Connected Members"
              description="Actual company teams, appointed team leads, and connected active team members"
              action={
                <Link
                  to="/teams"
                  className="text-xs font-medium text-[#0D9488] hover:text-[#0F766E]"
                >
                  Manage Teams →
                </Link>
              }
            />
            {teamsQuery.isLoading ? (
              <div className="p-5 text-xs text-[#64748B]">Loading teams and connections...</div>
            ) : teams.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  title="No teams created yet"
                  description="Create your company's teams and connect employees as team members to see live crew connections here."
                  action={
                    <Link to="/teams">
                      <Button variant="primary" size="sm">
                        <UsersRound className="h-3.5 w-3.5" />
                        Create Team &amp; Connect Members
                      </Button>
                    </Link>
                  }
                />
              </div>
            ) : (
              <div className="grid gap-4 p-5 md:grid-cols-2">
                {teams.map((team) => {
                  const activeMembers = team.members.filter((m) => m.isActive);
                  return (
                    <div
                      key={team.id}
                      className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-semibold text-[#172B4D]">{team.name}</h3>
                            {team.departmentName && (
                              <Badge variant="navy">{team.departmentName}</Badge>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-[#64748B]">
                            Team Lead: {team.teamLeadName ?? 'Unassigned'} · {activeMembers.length}{' '}
                            connected member(s)
                          </p>
                        </div>
                        <Badge variant={activeMembers.length > 0 ? 'teal' : 'neutral'}>
                          {activeMembers.length} Connected
                        </Badge>
                      </div>

                      {activeMembers.length === 0 ? (
                        <p className="mt-3 text-xs text-[#64748B]">
                          No members connected to this team yet.
                        </p>
                      ) : (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {activeMembers.map((member) => (
                            <span
                              key={member.id}
                              className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-medium text-[#172B4D]"
                            >
                              <span className="h-1.5 w-1.5 rounded-full bg-[#0D9488]" />
                              <span>{member.employeeName}</span>
                              <span className="text-[#64748B]">({member.roleInTeam})</span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </section>
      )}

      <section className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader
            title={
              isClient
                ? 'Shared Client Projects'
                : isWorker
                  ? 'Assigned Project Sites'
                  : 'Company Projects'
            }
            description="Live projects stored for your organization"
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
                No projects created yet. Open{' '}
                <Link to="/projects" className="font-medium text-[#0D9488] hover:underline">
                  Projects
                </Link>{' '}
                to create or view authorized project assignments.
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
                          {project.clientName ?? 'Internal'} · PM: {project.managerName ?? 'Unassigned'} ·{' '}
                          {project.location ?? 'Location TBD'}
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

        {isClient ? (
          <Card className="lg:col-span-5">
            <CardHeader
              title="Linked Milestone Progress"
              description="Live milestone completion across your shared projects"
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
              {allProjects.length === 0 ? (
                <p className="text-xs text-[#64748B]">
                  No projects linked to your client account yet.
                </p>
              ) : (
                allProjects.slice(0, 5).map((project) => (
                  <div key={project.id}>
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-[#172B4D]">{project.name}</span>
                      <span className="tabular-nums text-[#64748B]">
                        {project.completedMilestoneCount}/{project.milestoneCount} ({project.progressPercent}%)
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#F8FAFC] ring-1 ring-[#E2E8F0]">
                      <div
                        className="h-full rounded-full bg-[#0D9488]"
                        style={{ width: `${project.progressPercent}%` }}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>
        ) : (
          <Card className="lg:col-span-5">
            <CardHeader
              title="Organization Breakdown"
              description={
                isAdmin && adminMetrics
                  ? 'Registered roles, departments & employee availability'
                  : 'Departments and workforce allocation'
              }
              action={
                canReadDirectory ? (
                  <Link
                    to="/workforce"
                    className="text-xs font-medium text-[#0D9488] hover:text-[#0F766E]"
                  >
                    Directory →
                  </Link>
                ) : undefined
              }
            />
            <div className="space-y-4 p-5">
              {isAdmin && adminMetrics && (
                <div className="space-y-2 border-b border-[#E2E8F0] pb-4">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                    Registered Accounts by Role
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
              )}

              <div>
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  Departments ({departments.length})
                </div>
                {departments.length === 0 ? (
                  <p className="text-xs text-[#64748B]">No departments created yet.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {departments.map((dept) => (
                      <Badge key={dept.id} variant="neutral">
                        {dept.code}: {dept.name} ({dept.activeEmployeeCount})
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              {canReadDirectory && (
                <div className="space-y-2.5 border-t border-[#E2E8F0] pt-4">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                    Employee Availability ({employees.length})
                  </div>
                  {employees.length === 0 ? (
                    <p className="text-xs text-[#64748B]">
                      No employees added to the directory yet.
                    </p>
                  ) : (
                    AVAILABILITY_META.map(({ key, label, barClass }) => {
                      const count = employees.filter((w) => w.availability === key).length;
                      const pct = Math.round((count / employees.length) * 100);
                      return (
                        <div key={key}>
                          <div className="flex justify-between text-xs">
                            <span className="font-medium text-[#172B4D]">{label}</span>
                            <span className="tabular-nums text-[#64748B]">
                              {count} ({pct}%)
                            </span>
                          </div>
                          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#F8FAFC] ring-1 ring-[#E2E8F0]">
                            <div
                              className={`h-full rounded-full ${barClass}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </Card>
        )}
      </section>

      {canReadDirectory && (teamCapacityChart.length > 0 || projectProgressChart.length > 0) && (
        <section className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader
              title="Connected Members per Team"
              description="Live count of active employees connected to each team"
            />
            {teamCapacityChart.length === 0 ? (
              <div className="p-5 text-xs text-[#64748B]">
                Create teams and assign members to see live team capacity metrics.
              </div>
            ) : (
              <div className="h-64 p-4">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={teamCapacityChart} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: tickFill }} stroke={gridStroke} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: tickFill }} stroke={gridStroke} />
                    <Tooltip contentStyle={tooltipStyle} cursor={{ fill: cursorFill }} />
                    <Legend wrapperStyle={{ fontSize: '12px', color: tickFill }} />
                    <Bar
                      dataKey="connectedMembers"
                      name="Connected Members"
                      fill={isDark ? '#2DD4BF' : '#0D9488'}
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          <Card>
            <CardHeader
              title="Live Project Completion"
              description="Calculated from milestone completion across live company projects"
            />
            {projectProgressChart.length === 0 ? (
              <div className="p-5 text-xs text-[#64748B]">
                Create projects to compare live milestone progress.
              </div>
            ) : (
              <div className="h-64 p-4">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={projectProgressChart} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis dataKey="code" tick={{ fontSize: 11, fill: tickFill }} stroke={gridStroke} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: tickFill }} stroke={gridStroke} />
                    <Tooltip contentStyle={tooltipStyle} cursor={{ fill: cursorFill }} />
                    <Legend wrapperStyle={{ fontSize: '12px', color: tickFill }} />
                    <Bar
                      dataKey="progress"
                      name="Completion %"
                      fill={isDark ? '#38BDF8' : '#142D4E'}
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>
        </section>
      )}

      <section className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader
            title="Live Organization Updates"
            description="Latest recorded company, team, and project changes"
            action={<Activity className="h-4 w-4 text-[#64748B]" />}
          />
          {recentRecords.length === 0 ? (
            <div className="p-5 text-xs text-[#64748B]">No organization updates recorded yet.</div>
          ) : (
            <div className="divide-y divide-[#E2E8F0]">
              {recentRecords.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-3 px-5 py-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Badge variant="neutral">{item.badge}</Badge>
                      <span className="truncate font-semibold text-[#172B4D]">{item.title}</span>
                    </div>
                    <p className="mt-1 truncate text-[#64748B]">{item.subtitle}</p>
                  </div>
                  <span className="tabular-nums shrink-0 text-[11px] text-[#64748B]">
                    {new Date(item.updatedAtUtc).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader
            title={isClient ? 'Shared Project Target Dates' : 'Upcoming Project Target Dates'}
            description="Live end dates on open projects"
            action={<CalendarClock className="h-4 w-4 text-[#64748B]" />}
          />
          {upcomingTargetDates.length === 0 ? (
            <div className="p-5 text-xs text-[#64748B]">
              No upcoming project target dates set yet.
            </div>
          ) : (
            <div className="divide-y divide-[#E2E8F0]">
              {upcomingTargetDates.map((project) => (
                <div
                  key={project.id}
                  className="flex items-center justify-between gap-3 px-5 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="tabular-nums text-xs font-semibold text-[#0D9488]">
                        {project.projectCode}
                      </span>
                      <span className="truncate text-xs font-semibold text-[#172B4D]">
                        {project.name}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#64748B]">
                      PM: {project.managerName ?? 'Unassigned'} · {project.activeMemberCount} member(s)
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="tabular-nums text-xs text-[#64748B]">
                      {project.endDate ? new Date(project.endDate).toLocaleDateString() : '—'}
                    </span>
                    <Badge variant={PROJECT_STATUS_BADGE[project.status].variant}>
                      {PROJECT_STATUS_BADGE[project.status].label}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </section>
    </div>
  );
}

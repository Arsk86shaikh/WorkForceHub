import { useQuery } from '@tanstack/react-query';
import { BarChart3 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTheme } from '../../app/appPreferences';
import { Badge } from '../../components/ui/Badge';
import { Card, CardHeader } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { EmptyState, LoadingState } from '../../components/ui/StateViews';
import { useAuth } from '../auth/useAuth';
import { workforceApi } from '../employees/workforceApi';
import { projectsApi } from '../projects/projectsApi';

export function ReportsPage() {
  const { user } = useAuth();
  const { isDark } = useTheme();
  const primaryRole = user?.roles[0] ?? 'Worker';
  const gridStroke = isDark ? '#24344F' : '#E2E8F0';
  const tickFill = isDark ? '#A0AEC0' : '#64748B';
  const secondaryBarFill = isDark ? '#38BDF8' : '#142D4E';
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
  const isClient = primaryRole === 'Client';
  const canReadDirectory =
    primaryRole === 'CompanyAdmin' ||
    primaryRole === 'ProjectManager' ||
    primaryRole === 'Supervisor';

  const projectsQuery = useQuery({
    queryKey: ['reports', 'projects', user?.id],
    queryFn: () => projectsApi.listProjects({ page: 1, pageSize: 50 }),
    enabled: Boolean(user),
  });

  const teamsQuery = useQuery({
    queryKey: ['reports', 'teams'],
    queryFn: () => workforceApi.listTeams(false),
    enabled: Boolean(user) && canReadDirectory,
    retry: false,
  });

  const departmentsQuery = useQuery({
    queryKey: ['reports', 'departments'],
    queryFn: () => workforceApi.listDepartments(false),
    enabled: Boolean(user) && !isClient,
    retry: false,
  });

  if (projectsQuery.isLoading) {
    return <LoadingState message="Loading live authorization reports..." />;
  }

  const projects = projectsQuery.data?.items ?? [];
  const teams = teamsQuery.data ?? [];
  const departments = departmentsQuery.data ?? [];

  const progressChart = projects.map((p) => ({
    code: p.projectCode,
    progress: p.progressPercent,
  }));

  const teamChart = teams.map((t) => ({
    name: t.name,
    members: t.members.filter((m) => m.isActive).length,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports"
        description={
          isClient
            ? 'Progress summary scoped strictly to your explicitly linked client projects.'
            : 'Role-scoped delivery progress, team connections, and department capacity reports.'
        }
        actions={
          <Badge variant="neutral">
            <BarChart3 className="h-3.5 w-3.5" />
            Live Authorized Scope
          </Badge>
        }
      />

      {progressChart.length === 0 ? (
        <EmptyState
          title="No project completion metrics yet"
          description="Live project charts appear automatically once authorized projects are created for your company."
        />
      ) : (
        <Card>
          <CardHeader
            title="Project Completion Comparison"
            description="Percentage completion across live authorized projects"
          />
          <div className="h-64 p-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={progressChart} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="code" tick={{ fontSize: 11, fill: tickFill }} stroke={gridStroke} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: tickFill }} stroke={gridStroke} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: cursorFill }} />
                <Bar
                  dataKey="progress"
                  name="Completion %"
                  fill={isDark ? '#2DD4BF' : '#0D9488'}
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {!isClient && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader
              title="Connected Team Roster Size"
              description="Active connected members per team"
            />
            {teamChart.length === 0 ? (
              <div className="p-5 text-xs text-[#64748B]">
                No teams recorded yet in your organization.
              </div>
            ) : (
              <div className="h-64 p-4">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={teamChart} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: tickFill }} stroke={gridStroke} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: tickFill }} stroke={gridStroke} />
                    <Tooltip contentStyle={tooltipStyle} cursor={{ fill: cursorFill }} />
                    <Bar
                      dataKey="members"
                      name="Connected Members"
                      fill={secondaryBarFill}
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          <Card className="overflow-hidden">
            <CardHeader
              title="Department Staffing Summary"
              description="Active employee allocation across company departments"
            />
            {departments.length === 0 ? (
              <div className="p-5 text-xs text-[#64748B]">
                No departments created yet in your organization.
              </div>
            ) : (
              <div className="divide-y divide-[#E2E8F0]">
                {departments.map((dept) => (
                  <div
                    key={dept.id}
                    className="flex items-center justify-between px-5 py-3 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-[#172B4D]">{dept.name}</span>
                      <span className="ml-2 text-[#64748B]">({dept.code})</span>
                    </div>
                    <Badge variant="neutral">{dept.activeEmployeeCount} active</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}

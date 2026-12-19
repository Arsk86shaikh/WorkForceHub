import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Briefcase,
  GitBranch,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Badge, type BadgeVariant } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { DetailDrawer } from '../../components/ui/DetailDrawer';
import { PageHeader } from '../../components/ui/PageHeader';
import { EmptyState, ErrorState, LoadingState, SuccessBanner } from '../../components/ui/StateViews';
import type { AvailabilityStatus, Employee, EmploymentStatus } from '../../types/workforce';
import { parseApiError, type ParsedApiError } from '../../utils/errorParser';
import { authApi } from '../auth/authApi';
import { UserDirectoryPage } from '../auth/UserDirectoryPage';
import { useAuth } from '../auth/useAuth';
import { workforceApi } from './workforceApi';

const AVAILABILITY_LABELS: Record<AvailabilityStatus, { label: string; badge: BadgeVariant }> = {
  OnSite: { label: 'On Site', badge: 'teal' },
  Available: { label: 'Available', badge: 'success' },
  Assigned: { label: 'Assigned', badge: 'info' },
  OnLeave: { label: 'On Leave', badge: 'warning' },
  Unavailable: { label: 'Unavailable', badge: 'neutral' },
};

const employeeSchema = z.object({
  employeeCode: z.string().trim().min(2, 'Employee code is required.').max(30),
  fullName: z.string().trim().min(2, 'Full name is required.').max(150),
  email: z.email('Enter a valid work email address.'),
  phone: z.string().max(40).optional().or(z.literal('')),
  departmentId: z.string().optional().or(z.literal('')),
  managerEmployeeId: z.string().optional().or(z.literal('')),
  userId: z.string().optional().or(z.literal('')),
  designation: z.string().trim().min(2, 'Designation is required.').max(100),
  workLocation: z.string().max(120).optional().or(z.literal('')),
  skillsText: z.string().max(500).optional().or(z.literal('')),
  availability: z.enum(['Available', 'Assigned', 'OnSite', 'OnLeave', 'Unavailable']),
});

type EmployeeFormValues = z.infer<typeof employeeSchema>;

export function WorkforcePage() {
  const { user } = useAuth();
  const isAdmin = user?.roles.includes('CompanyAdmin') ?? false;
  const isProjectManager = user?.roles.includes('ProjectManager') ?? false;
  const canManageEmployees = isAdmin || isProjectManager;
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'directory' | 'hierarchy' | 'accounts'>('directory');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState<'' | AvailabilityStatus>('');
  const [statusFilter, setStatusFilter] = useState<'' | EmploymentStatus>('');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [formError, setFormError] = useState<ParsedApiError | null>(null);
  const [actionError, setActionError] = useState<ParsedApiError | null>(null);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  const employeesQuery = useQuery({
    queryKey: [
      'employees',
      page,
      search,
      departmentFilter,
      availabilityFilter,
      statusFilter,
    ],
    queryFn: () =>
      workforceApi.listEmployees({
        page,
        pageSize: 12,
        search: search.trim() || undefined,
        departmentId: departmentFilter || undefined,
        availability: availabilityFilter || undefined,
        employmentStatus: statusFilter || undefined,
      }),
    enabled: tab === 'directory',
  });

  const departmentsQuery = useQuery({
    queryKey: ['departments', 'active'],
    queryFn: () => workforceApi.listDepartments(false),
    enabled: tab === 'directory' || tab === 'hierarchy' || drawerOpen,
  });

  const hierarchyQuery = useQuery({
    queryKey: ['employees', 'hierarchy'],
    queryFn: workforceApi.getHierarchy,
    enabled: tab === 'hierarchy',
  });

  const activeManagersQuery = useQuery({
    queryKey: ['employees', 'active-options'],
    queryFn: () =>
      workforceApi.listEmployees({ page: 1, pageSize: 50, employmentStatus: 'Active' }),
    enabled: canManageEmployees && drawerOpen,
  });

  const linkableUsersQuery = useQuery({
    queryKey: ['auth-users', 'link-options'],
    queryFn: () => authApi.listUsers(1, 50),
    enabled: isAdmin && drawerOpen,
  });

  const form = useForm<EmployeeFormValues>({
    resolver: zodResolver(employeeSchema),
    defaultValues: {
      employeeCode: '',
      fullName: '',
      email: '',
      phone: '',
      departmentId: '',
      managerEmployeeId: '',
      userId: '',
      designation: '',
      workLocation: '',
      skillsText: '',
      availability: 'Available',
    },
  });

  const saveMutation = useMutation({
    mutationFn: (values: EmployeeFormValues) => {
      const payload = {
        employeeCode: values.employeeCode,
        fullName: values.fullName,
        email: values.email,
        phone: values.phone?.trim() || null,
        departmentId: values.departmentId || null,
        managerEmployeeId: values.managerEmployeeId || null,
        userId: values.userId || null,
        designation: values.designation,
        workLocation: values.workLocation?.trim() || null,
        skills: (values.skillsText ?? '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        availability: values.availability,
      };
      return editingEmployee
        ? workforceApi.updateEmployee(editingEmployee.id, payload)
        : workforceApi.createEmployee(payload);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['employees'] });
      await queryClient.invalidateQueries({ queryKey: ['departments'] });
      await queryClient.invalidateQueries({ queryKey: ['teams'] });
      setFormError(null);
      setDrawerOpen(false);
      setEditingEmployee(null);
    },
    onError: (err) => {
      setFormError(parseApiError(err, 'Could not save employee record.'));
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      workforceApi.updateEmployeeStatus(id, isActive, 'Available'),
    onSuccess: async () => {
      setActionError(null);
      await queryClient.invalidateQueries({ queryKey: ['employees'] });
      await queryClient.invalidateQueries({ queryKey: ['departments'] });
    },
    onError: (err) => {
      setActionError(parseApiError(err, 'Could not update employee status.'));
    },
  });

  const syncMutation = useMutation({
    mutationFn: workforceApi.syncAccounts,
    onSuccess: async (res) => {
      setActionError(null);
      setSyncMessage(
        res.createdCount > 0
          ? `Synced ${res.createdCount} registered login account(s) into the Workforce directory. Edit them to assign Department and Reporting Manager.`
          : 'All registered Project Manager, Supervisor, and Worker accounts are already linked in the directory.',
      );
      await queryClient.invalidateQueries({ queryKey: ['employees'] });
      await queryClient.invalidateQueries({ queryKey: ['teams'] });
      await queryClient.invalidateQueries({ queryKey: ['departments'] });
    },
    onError: (err) => {
      setActionError(parseApiError(err, 'Could not sync login accounts.'));
    },
  });

  function openCreateDrawer() {
    setEditingEmployee(null);
    setFormError(null);
    form.reset({
      employeeCode: '',
      fullName: '',
      email: '',
      phone: '',
      departmentId: '',
      managerEmployeeId: '',
      userId: '',
      designation: '',
      workLocation: '',
      skillsText: '',
      availability: 'Available',
    });
    setDrawerOpen(true);
  }

  function openEditDrawer(emp: Employee) {
    setEditingEmployee(emp);
    setFormError(null);
    form.reset({
      employeeCode: emp.employeeCode,
      fullName: emp.fullName,
      email: emp.email,
      phone: emp.phone ?? '',
      departmentId: emp.departmentId ?? '',
      managerEmployeeId: emp.managerEmployeeId ?? '',
      userId: emp.userId ?? '',
      designation: emp.designation,
      workLocation: emp.workLocation ?? '',
      skillsText: emp.skills.join(', '),
      availability: emp.availability,
    });
    setDrawerOpen(true);
  }

  const paged = employeesQuery.data;
  const employees = paged?.items ?? [];
  const totalPages = paged ? Math.max(1, Math.ceil(paged.totalCount / paged.pageSize)) : 1;
  const departments = departmentsQuery.data ?? [];
  const linkableUsers = (linkableUsersQuery.data?.items ?? []).filter(
    (u) => !u.roles.includes('Client'),
  );
  const managerOptions = (activeManagersQuery.data?.items ?? []).filter(
    (m) => m.id !== editingEmployee?.id,
  );

  const hierarchy = hierarchyQuery.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Workforce"
        description="Search site personnel, departments, skills, reporting hierarchy (Admin → Project Manager → Supervisor → Employees), and user accounts."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canManageEmployees && tab !== 'accounts' && (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={syncMutation.isPending}
                  onClick={() => syncMutation.mutate()}
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncMutation.isPending ? 'animate-spin' : ''}`} />
                  {syncMutation.isPending ? 'Syncing...' : 'Sync Login Accounts'}
                </Button>
                {tab === 'directory' && (
                  <Button variant="primary" size="sm" onClick={openCreateDrawer}>
                    <Plus className="h-3.5 w-3.5" />
                    {isAdmin ? 'Add Employee' : 'Add Supervisor / Employee'}
                  </Button>
                )}
              </>
            )}
            <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-white p-1">
              <button
                type="button"
                onClick={() => setTab('directory')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  tab === 'directory'
                    ? 'bg-[#0D9488] text-white'
                    : 'text-[#64748B] hover:text-[#172B4D]'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                Worker Directory
              </button>
              <button
                type="button"
                onClick={() => setTab('hierarchy')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  tab === 'hierarchy'
                    ? 'bg-[#0D9488] text-white'
                    : 'text-[#64748B] hover:text-[#172B4D]'
                }`}
              >
                <GitBranch className="h-3.5 w-3.5" />
                Org Hierarchy
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setTab('accounts')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    tab === 'accounts'
                      ? 'bg-[#0D9488] text-white'
                      : 'text-[#64748B] hover:text-[#172B4D]'
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  User Accounts
                </button>
              )}
            </div>
          </div>
        }
      />

      {syncMessage && <SuccessBanner message={syncMessage} />}
      {tab === 'accounts' && isAdmin ? (
        <UserDirectoryPage />
      ) : tab === 'hierarchy' ? (
        hierarchyQuery.isLoading ? (
          <LoadingState message="Loading department and supervisor hierarchy..." />
        ) : hierarchyQuery.isError ? (
          <ErrorState
            title="Could not load hierarchy"
            message={parseApiError(hierarchyQuery.error).detail}
            onRetry={() => void hierarchyQuery.refetch()}
          />
        ) : !hierarchy || (hierarchy.admins.length === 0 && hierarchy.departments.length === 0) ? (
          <EmptyState
            title="No department hierarchy yet"
            description="Create departments in Settings, add Project Managers and Supervisors here, and organize crews in Teams to see department-wise counts under each supervisor."
          />
        ) : (() => {
          const allDeptEmployees = hierarchy.departments.flatMap((d) =>
            d.employees.map((e) => ({ ...e, departmentName: d.departmentName })),
          );
          const allSupervisors = hierarchy.departments.flatMap((d) =>
            d.supervisors.map((s) => ({ ...s, departmentName: d.departmentName })),
          );
          const projectManagers = allDeptEmployees.filter(
            (e) =>
              e.userRole === 'ProjectManager' ||
              (!e.userRole && e.designation.toLowerCase().includes('project manager')),
          );
          const pmIds = new Set(projectManagers.map((pm) => pm.id));
          const unassignedSupervisors = allSupervisors.filter(
            (s) => !pmIds.has(s.employeeId) && (!s.reportingManagerEmployeeId || !pmIds.has(s.reportingManagerEmployeeId)),
          );

          return (
            <div className="space-y-5">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Card className="p-4">
                  <div className="text-xs text-[#64748B]">Total Active Employees</div>
                  <div className="mt-1 tabular-nums text-2xl font-bold text-[#172B4D]">
                    {hierarchy.totalActiveEmployees}
                  </div>
                </Card>
                <Card className="p-4">
                  <div className="text-xs text-[#64748B]">Project Managers</div>
                  <div className="mt-1 tabular-nums text-2xl font-bold text-[#142D4E]">
                    {hierarchy.totalProjectManagers}
                  </div>
                </Card>
                <Card className="p-4">
                  <div className="text-xs text-[#64748B]">Supervisors / Team Leads</div>
                  <div className="mt-1 tabular-nums text-2xl font-bold text-[#0D9488]">
                    {hierarchy.totalSupervisors}
                  </div>
                </Card>
                <Card className="p-4">
                  <div className="text-xs text-[#64748B]">Active Departments</div>
                  <div className="mt-1 tabular-nums text-2xl font-bold text-[#172B4D]">
                    {hierarchy.departments.length}
                  </div>
                </Card>
              </div>

              <Card className="p-5">
                <div className="border-b border-[#E2E8F0] pb-3">
                  <h2 className="text-base font-semibold text-[#172B4D]">
                    Reporting Hierarchy Tree
                  </h2>
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    Company Admin → Project Manager → Supervisor / Team Lead → Employees
                  </p>
                </div>

                <div className="mt-4 space-y-4">
                  <div className="rounded-lg border border-[#142D4E]/20 bg-[#142D4E]/5 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <Badge variant="navy">Level 1 · Company Admin</Badge>
                        <div className="mt-1.5 flex flex-wrap gap-2">
                          {hierarchy.admins.length === 0 ? (
                            <span className="text-xs text-[#64748B]">No admin account found</span>
                          ) : (
                            hierarchy.admins.map((admin) => (
                              <span
                                key={admin.userId}
                                className="rounded-md border border-[#142D4E]/20 bg-white px-2.5 py-1 text-xs font-semibold text-[#172B4D]"
                              >
                                {admin.fullName}{' '}
                                <span className="font-normal text-[#64748B]">({admin.email})</span>
                              </span>
                            ))
                          )}
                        </div>
                      </div>
                      <Badge variant="neutral">
                        {projectManagers.length} Project Manager(s)
                      </Badge>
                    </div>

                    <div className="mt-4 space-y-3 border-l-2 border-[#142D4E]/25 pl-4 sm:pl-6">
                      {projectManagers.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-[#E2E8F0] bg-white p-3.5 text-xs text-[#64748B]">
                          No Project Manager added to the employee directory yet. Click{' '}
                          <span className="font-semibold text-[#172B4D]">Add Employee</span> to add
                          a Project Manager under Admin.
                        </div>
                      ) : (
                        projectManagers.map((pm) => {
                          const pmSupervisors = allSupervisors.filter(
                            (s) => s.reportingManagerEmployeeId === pm.id && s.employeeId !== pm.id,
                          );
                          const pmDirectStaff = allDeptEmployees.filter(
                            (e) =>
                              e.managerEmployeeId === pm.id &&
                              !pmSupervisors.some((s) => s.employeeId === e.id),
                          );
                          const totalUnderPm =
                            pmSupervisors.length +
                            pmSupervisors.reduce((acc, s) => acc + s.totalEmployeesUnderSupervisor, 0) +
                            pmDirectStaff.length;

                          return (
                            <div
                              key={pm.id}
                              className="rounded-lg border border-[#E2E8F0] bg-white p-4"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <Badge variant="info">Level 2 · Project Manager</Badge>
                                    <span className="text-sm font-semibold text-[#172B4D]">
                                      {pm.fullName}{' '}
                                      <span className="tabular-nums text-xs font-normal text-[#0D9488]">
                                        ({pm.employeeCode})
                                      </span>
                                    </span>
                                  </div>
                                  <p className="mt-1 text-xs text-[#64748B]">
                                    {pm.designation} · {pm.departmentName}
                                  </p>
                                </div>
                                <Badge variant="teal">
                                  {pmSupervisors.length} supervisor(s) · {totalUnderPm} under PM
                                </Badge>
                              </div>

                              <div className="mt-3 space-y-2.5 border-l-2 border-[#0D9488]/30 pl-4">
                                {pmSupervisors.length === 0 && pmDirectStaff.length === 0 ? (
                                  <p className="text-xs text-[#64748B]">
                                    No supervisors or staff assigned under {pm.fullName} yet.
                                  </p>
                                ) : (
                                  <>
                                    {pmSupervisors.map((sup) => (
                                      <div
                                        key={sup.employeeId}
                                        className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3"
                                      >
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                          <div>
                                            <div className="flex flex-wrap items-center gap-2">
                                              <Badge variant="teal">Level 3 · Supervisor</Badge>
                                              <span className="text-xs font-semibold text-[#172B4D]">
                                                {sup.fullName} ({sup.employeeCode})
                                              </span>
                                            </div>
                                            <p className="mt-0.5 text-[11px] text-[#64748B]">
                                              {sup.designation} · {sup.departmentName}
                                            </p>
                                          </div>
                                          <Badge variant="navy">
                                            {sup.totalEmployeesUnderSupervisor} employee(s) under
                                          </Badge>
                                        </div>

                                        {sup.teamsLed.length > 0 && (
                                          <div className="mt-2 flex flex-wrap gap-1.5">
                                            {sup.teamsLed.map((team) => (
                                              <span
                                                key={team.teamId}
                                                className="rounded border border-[#0D9488]/30 bg-white px-2 py-0.5 text-[11px] font-medium text-[#0F766E]"
                                              >
                                                Team: {team.teamName} ({team.activeMemberCount})
                                              </span>
                                            ))}
                                          </div>
                                        )}

                                        <div className="mt-2 border-l-2 border-slate-200 pl-3">
                                          {sup.employeesUnderSupervisor.length === 0 ? (
                                            <p className="text-[11px] text-[#64748B]">
                                              No employees assigned under this supervisor yet.
                                            </p>
                                          ) : (
                                            <div className="flex flex-wrap gap-1.5">
                                              {sup.employeesUnderSupervisor.map((emp) => (
                                                <span
                                                  key={emp.id}
                                                  className="rounded border border-[#E2E8F0] bg-white px-2 py-0.5 text-[11px] text-[#172B4D]"
                                                >
                                                  {emp.fullName} ({emp.employeeCode}) ·{' '}
                                                  <span className="text-[#64748B]">
                                                    {emp.designation}
                                                  </span>
                                                </span>
                                              ))}
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    ))}

                                    {pmDirectStaff.length > 0 && (
                                      <div className="rounded-md border border-[#E2E8F0] bg-white p-3">
                                        <div className="text-[11px] font-semibold text-[#64748B]">
                                          Direct Employees under {pm.fullName} ({pmDirectStaff.length})
                                        </div>
                                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                                          {pmDirectStaff.map((emp) => (
                                            <span
                                              key={emp.id}
                                              className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[11px] text-[#172B4D]"
                                            >
                                              {emp.fullName} ({emp.employeeCode})
                                            </span>
                                          ))}
                                        </div>
                                      </div>
                                    )}
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}

                      {unassignedSupervisors.length > 0 && (
                        <div className="rounded-lg border border-dashed border-[#E2E8F0] bg-white p-4">
                          <div className="text-xs font-semibold text-[#172B4D]">
                            Supervisors Not Yet Linked to a Project Manager ({unassignedSupervisors.length})
                          </div>
                          <div className="mt-2.5 grid gap-2.5 md:grid-cols-2">
                            {unassignedSupervisors.map((sup) => (
                              <div
                                key={sup.employeeId}
                                className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-[#172B4D]">
                                    {sup.fullName} ({sup.employeeCode})
                                  </span>
                                  <Badge variant="teal">
                                    {sup.totalEmployeesUnderSupervisor} under supervisor
                                  </Badge>
                                </div>
                                <div className="mt-0.5 text-[11px] text-[#64748B]">
                                  {sup.designation} · {sup.departmentName}
                                </div>
                                {sup.employeesUnderSupervisor.length > 0 && (
                                  <div className="mt-2 flex flex-wrap gap-1">
                                    {sup.employeesUnderSupervisor.map((emp) => (
                                      <span
                                        key={emp.id}
                                        className="rounded border border-[#E2E8F0] bg-white px-1.5 py-0.5 text-[10px] text-[#172B4D]"
                                      >
                                        {emp.fullName}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </Card>

              {hierarchy.departments.map((dept) => (
                <Card key={dept.departmentId ?? 'unassigned'} className="p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge variant="navy">{dept.departmentCode}</Badge>
                        <h2 className="text-base font-semibold text-[#172B4D]">
                          {dept.departmentName}
                        </h2>
                      </div>
                      <p className="mt-1 text-xs text-[#64748B]">
                        {dept.projectManagerCount} project manager(s) · {dept.supervisorCount}{' '}
                        supervisor(s) / lead(s) · {dept.teamCount} team(s)
                      </p>
                    </div>
                    <Badge variant="teal">{dept.totalEmployees} employee(s)</Badge>
                  </div>

                  {dept.supervisors.length === 0 ? (
                    <p className="mt-3 text-xs text-[#64748B]">
                      No supervisors or team leads assigned in this department yet.
                    </p>
                  ) : (
                    <div className="mt-4 grid gap-3 md:grid-cols-2">
                      {dept.supervisors.map((sup) => (
                        <div
                          key={sup.employeeId}
                          className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="text-sm font-semibold text-[#172B4D]">
                                {sup.fullName}{' '}
                                <span className="tabular-nums text-xs font-normal text-[#0D9488]">
                                  ({sup.employeeCode})
                                </span>
                              </div>
                              <div className="text-xs text-[#64748B]">
                                {sup.designation}
                                {sup.reportingManagerName
                                  ? ` · Reports to: ${sup.reportingManagerName}`
                                  : ''}
                              </div>
                            </div>
                            <Badge variant="teal">
                              {sup.totalEmployeesUnderSupervisor} under supervisor
                            </Badge>
                          </div>
                          <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-[#64748B]">
                            <span>Direct reports: {sup.directReportsCount}</span>
                            <span>·</span>
                            <span>Active team members: {sup.teamMembersCount}</span>
                          </div>
                          {sup.teamsLed.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {sup.teamsLed.map((team) => (
                                <span
                                  key={team.teamId}
                                  className="rounded border border-[#E2E8F0] bg-white px-2 py-0.5 text-[11px] text-[#172B4D]"
                                >
                                  {team.teamName} ({team.activeMemberCount})
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              ))}
            </div>
          );
        })()
      ) : (
        <>
          <Card className="p-4">
            <div className="grid gap-3 md:grid-cols-12">
              <div className="relative md:col-span-5">
                <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#64748B]" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search name, code, designation, skill, location..."
                  className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] py-2 pr-3 pl-9 text-sm text-[#172B4D] outline-none focus:border-[#0D9488] focus:bg-white"
                />
              </div>
              <div className="md:col-span-3">
                <select
                  value={departmentFilter}
                  onChange={(e) => {
                    setDepartmentFilter(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Filter by department"
                  className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
                >
                  <option value="">All Departments</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <select
                  value={availabilityFilter}
                  onChange={(e) => {
                    setAvailabilityFilter(e.target.value as '' | AvailabilityStatus);
                    setPage(1);
                  }}
                  aria-label="Filter by availability"
                  className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
                >
                  <option value="">All Availability</option>
                  <option value="OnSite">On Site</option>
                  <option value="Assigned">Assigned</option>
                  <option value="Available">Available</option>
                  <option value="OnLeave">On Leave</option>
                  <option value="Unavailable">Unavailable</option>
                </select>
              </div>
              <div className="md:col-span-2">
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value as '' | EmploymentStatus);
                    setPage(1);
                  }}
                  aria-label="Filter by employment status"
                  className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
                >
                  <option value="">All Status</option>
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
            </div>
          </Card>

          {actionError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
              <div className="font-semibold">{actionError.title}</div>
              <div>{actionError.detail}</div>
            </div>
          )}

          {employeesQuery.isLoading ? (
            <LoadingState message="Loading workforce directory..." />
          ) : employeesQuery.isError ? (
            <ErrorState
              title="Could not load workforce directory"
              message={parseApiError(employeesQuery.error).detail}
              onRetry={() => void employeesQuery.refetch()}
            />
          ) : employees.length === 0 ? (
            <EmptyState
              title="No matching employees found"
              description="Add an employee record or adjust your search and filter selections."
              action={
                isAdmin ? (
                  <Button variant="primary" size="sm" onClick={openCreateDrawer}>
                    <Plus className="h-3.5 w-3.5" />
                    Add First Employee
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setSearch('');
                      setDepartmentFilter('');
                      setAvailabilityFilter('');
                      setStatusFilter('');
                      setPage(1);
                    }}
                  >
                    Clear filters
                  </Button>
                )
              }
            />
          ) : (
            <>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {employees.map((worker) => {
                  const availMeta = AVAILABILITY_LABELS[worker.availability];
                  const isInactive = worker.employmentStatus === 'Inactive';
                  return (
                    <Card key={worker.id} className="flex flex-col justify-between p-5">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="tabular-nums text-[11px] font-semibold text-[#0D9488]">
                              {worker.employeeCode}
                            </span>
                            <h3 className="text-base font-semibold text-[#172B4D]">
                              {worker.fullName}
                            </h3>
                            <p className="text-xs text-[#64748B]">{worker.designation}</p>
                          </div>
                          <div className="flex flex-col items-end gap-1">
                            <Badge variant={isInactive ? 'neutral' : availMeta.badge} dot>
                              {isInactive ? 'Inactive' : availMeta.label}
                            </Badge>
                          </div>
                        </div>

                        <div className="mt-4 space-y-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#64748B]">Department</span>
                            <span className="font-medium text-[#172B4D]">
                              {worker.departmentName ?? 'Unassigned'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#64748B]">Active Teams</span>
                            <span className="tabular-nums font-medium text-[#172B4D]">
                              {worker.activeTeamCount}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1 text-[#64748B]">
                              <MapPin className="h-3 w-3" />
                              Location
                            </span>
                            <span className="truncate font-medium text-[#172B4D]">
                              {worker.workLocation ?? 'Not set'}
                            </span>
                          </div>
                        </div>

                        {worker.skills.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {worker.skills.map((skill) => (
                              <span
                                key={skill}
                                className="rounded border border-[#E2E8F0] bg-white px-2 py-0.5 text-[11px] font-medium text-[#172B4D]"
                              >
                                {skill}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="mt-4 space-y-2 border-t border-[#E2E8F0] pt-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
                          <span className="inline-flex items-center gap-1">
                            <Briefcase className="h-3 w-3" />
                            Reports to: {worker.managerName ?? 'Operations Lead'}
                          </span>
                          <div className="flex items-center gap-2">
                            <span title={worker.email} className="inline-flex items-center gap-1">
                              <Mail className="h-3 w-3" />
                            </span>
                            {worker.phone && (
                              <span title={worker.phone} className="inline-flex items-center gap-1">
                                <Phone className="h-3 w-3" />
                              </span>
                            )}
                          </div>
                        </div>

                        {canManageEmployees && (
                          <div className="flex items-center justify-end gap-2 pt-1">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => openEditDrawer(worker)}
                            >
                              <Pencil className="h-3 w-3" />
                              Edit
                            </Button>
                            {isAdmin && (
                              <Button
                                variant="secondary"
                                size="sm"
                                disabled={statusMutation.isPending}
                                onClick={() =>
                                  statusMutation.mutate({
                                    id: worker.id,
                                    isActive: isInactive,
                                  })
                                }
                              >
                                {isInactive ? (
                                  <>
                                    <UserCheck className="h-3 w-3" />
                                    Reactivate
                                  </>
                                ) : (
                                  <>
                                    <UserX className="h-3 w-3" />
                                    Deactivate
                                  </>
                                )}
                              </Button>
                            )}
                          </div>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>

              {paged && totalPages > 1 && (
                <div className="flex items-center justify-between text-xs text-[#64748B]">
                  <span>
                    Page <strong className="text-[#172B4D]">{paged.page}</strong> of {totalPages} (
                    {paged.totalCount} total)
                  </span>
                  <div className="flex gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={paged.page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={paged.page >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}

          <DetailDrawer
            open={drawerOpen}
            title={editingEmployee ? `Edit ${editingEmployee.fullName}` : 'Add Employee'}
            subtitle="Workforce Record"
            onClose={() => setDrawerOpen(false)}
          >
            <form
              onSubmit={form.handleSubmit((values) => saveMutation.mutate(values))}
              className="space-y-4"
              noValidate
            >
              {formError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
                  <div className="font-semibold">{formError.title}</div>
                  <div>{formError.detail}</div>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#172B4D]">
                    Employee Code
                  </label>
                  <input
                    type="text"
                    placeholder="EMP-101"
                    {...form.register('employeeCode')}
                    className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm uppercase text-[#172B4D] outline-none focus:border-[#0D9488]"
                  />
                  {form.formState.errors.employeeCode && (
                    <p className="mt-1 text-xs text-rose-700">
                      {form.formState.errors.employeeCode.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#172B4D]">
                    Availability
                  </label>
                  <select
                    {...form.register('availability')}
                    className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
                  >
                    <option value="Available">Available</option>
                    <option value="Assigned">Assigned</option>
                    <option value="OnSite">On Site</option>
                    <option value="OnLeave">On Leave</option>
                    <option value="Unavailable">Unavailable</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172B4D]">Full Name</label>
                <input
                  type="text"
                  placeholder="Rohan Kulkarni"
                  {...form.register('fullName')}
                  className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
                />
                {form.formState.errors.fullName && (
                  <p className="mt-1 text-xs text-rose-700">
                    {form.formState.errors.fullName.message}
                  </p>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#172B4D]">Email</label>
                  <input
                    type="email"
                    placeholder="rohan@company.com"
                    {...form.register('email')}
                    className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
                  />
                  {form.formState.errors.email && (
                    <p className="mt-1 text-xs text-rose-700">
                      {form.formState.errors.email.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#172B4D]">Phone</label>
                  <input
                    type="text"
                    placeholder="+91 98200 11223"
                    {...form.register('phone')}
                    className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#172B4D]">Designation</label>
                  <input
                    type="text"
                    placeholder="Senior Site Engineer"
                    {...form.register('designation')}
                    className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
                  />
                  {form.formState.errors.designation && (
                    <p className="mt-1 text-xs text-rose-700">
                      {form.formState.errors.designation.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#172B4D]">
                    Work Location
                  </label>
                  <input
                    type="text"
                    placeholder="North Substation Site"
                    {...form.register('workLocation')}
                    className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#172B4D]">Department</label>
                  <select
                    {...form.register('departmentId')}
                    className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
                  >
                    <option value="">Unassigned</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#172B4D]">
                    Reporting Manager
                  </label>
                  <select
                    {...form.register('managerEmployeeId')}
                    className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
                  >
                    <option value="">None / Operations Lead</option>
                    {managerOptions.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.fullName} ({m.employeeCode})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172B4D]">
                  Linked Login Account (Optional)
                </label>
                <select
                  {...form.register('userId')}
                  className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
                >
                  <option value="">No linked login user</option>
                  {linkableUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.fullName} ({u.email}) — {u.roles[0]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172B4D]">
                  Skills (comma-separated)
                </label>
                <input
                  type="text"
                  placeholder="OSHA 30, Structural Rigging, Concrete QA"
                  {...form.register('skillsText')}
                  className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setDrawerOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={saveMutation.isPending}
                >
                  {saveMutation.isPending
                    ? 'Saving...'
                    : editingEmployee
                      ? 'Save Changes'
                      : 'Create Employee'}
                </Button>
              </div>
            </form>
          </DetailDrawer>
        </>
      )}
    </div>
  );
}

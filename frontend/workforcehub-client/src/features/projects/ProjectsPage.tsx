import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Layers,
  LayoutGrid,
  Link2,
  List,
  MapPin,
  Pencil,
  Plus,
  Search,
  ThumbsUp,
  Trash2,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { Badge, type BadgeVariant } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { DetailDrawer } from '../../components/ui/DetailDrawer';
import { PageHeader } from '../../components/ui/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import type {
  Client,
  Milestone,
  MilestoneStatus,
  PriorityLevel,
  ProjectMemberRole,
  ProjectStatus,
  ProjectSummary,
} from '../../types/projects';
import type { WorkTaskStatus } from '../../types/tasks';
import { parseApiError, type ParsedApiError } from '../../utils/errorParser';
import { authApi } from '../auth/authApi';
import { useAuth } from '../auth/useAuth';
import { workforceApi } from '../employees/workforceApi';
import { tasksApi } from '../tasks/tasksApi';
import { projectsApi } from './projectsApi';

const TASK_STATUS_BADGE: Record<WorkTaskStatus, { label: string; variant: BadgeVariant }> = {
  Pending: { label: 'Pending', variant: 'neutral' },
  InProgress: { label: 'In Progress', variant: 'info' },
  OnHold: { label: 'On Hold', variant: 'warning' },
  InReview: { label: 'In Review', variant: 'teal' },
  Completed: { label: 'Completed', variant: 'success' },
  Rejected: { label: 'Rejected', variant: 'danger' },
};

const STATUS_BADGE: Record<ProjectStatus, { label: string; variant: BadgeVariant }> = {
  Planning: { label: 'Planning', variant: 'info' },
  Active: { label: 'Active', variant: 'teal' },
  OnHold: { label: 'On Hold', variant: 'warning' },
  Completed: { label: 'Completed', variant: 'success' },
  Cancelled: { label: 'Cancelled', variant: 'danger' },
  Archived: { label: 'Archived', variant: 'neutral' },
};

const PRIORITY_BADGE: Record<PriorityLevel, BadgeVariant> = {
  Critical: 'danger',
  High: 'warning',
  Medium: 'info',
  Low: 'neutral',
};

const MILESTONE_BADGE: Record<MilestoneStatus, { label: string; variant: BadgeVariant }> = {
  Pending: { label: 'Pending', variant: 'neutral' },
  InProgress: { label: 'In Progress', variant: 'teal' },
  Completed: { label: 'Completed', variant: 'success' },
  Cancelled: { label: 'Cancelled', variant: 'danger' },
};

const projectSchema = z
  .object({
    projectCode: z.string().trim().min(2, 'Project code is required.').max(30),
    name: z.string().trim().min(2, 'Project name is required.').max(150),
    description: z.string().max(1000).optional().or(z.literal('')),
    location: z.string().max(150).optional().or(z.literal('')),
    departmentId: z.string().optional().or(z.literal('')),
    clientId: z.string().optional().or(z.literal('')),
    managerEmployeeId: z.string().optional().or(z.literal('')),
    startDate: z.string().optional().or(z.literal('')),
    endDate: z.string().optional().or(z.literal('')),
    priority: z.enum(['Low', 'Medium', 'High', 'Critical']),
    budget: z.coerce.number().min(0, 'Budget must be zero or greater.'),
  })
  .refine(
    (data) => !data.startDate || !data.endDate || data.endDate >= data.startDate,
    {
      message: 'End date cannot be earlier than start date.',
      path: ['endDate'],
    },
  );

const clientSchema = z.object({
  name: z.string().trim().min(2, 'Client name is required.').max(150),
  contactName: z.string().max(120).optional().or(z.literal('')),
  contactEmail: z.union([z.email('Enter a valid email address.'), z.literal('')]),
  contactPhone: z.string().max(40).optional().or(z.literal('')),
  notes: z.string().max(400).optional().or(z.literal('')),
});

const milestoneSchema = z.object({
  name: z.string().trim().min(2, 'Milestone name is required.').max(150),
  description: z.string().max(500).optional().or(z.literal('')),
  dueDate: z.string().optional().or(z.literal('')),
});

type ProjectFormValues = z.infer<typeof projectSchema>;
type ClientFormValues = z.infer<typeof clientSchema>;
type MilestoneFormValues = z.infer<typeof milestoneSchema>;

function normalizeCurrencyCode(raw?: string | null): string {
  const code = (raw || 'INR').trim().toUpperCase();
  return code === 'IND' ? 'INR' : code;
}

function formatBudget(amount: number | null, rawCurrency = 'INR'): string {
  if (amount === null) return 'Restricted';
  const currency = normalizeCurrencyCode(rawCurrency);
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString(locale)}`;
  }
}

export function ProjectsPage() {
  const { user } = useAuth();
  const isAdmin = user?.roles.includes('CompanyAdmin') ?? false;
  const canManageProjects =
    user?.roles.some((r) => r === 'CompanyAdmin' || r === 'ProjectManager') ?? false;
  const isClientRole =
    (user?.roles.includes('Client') ?? false) && !canManageProjects;
  const canViewBudget = isAdmin || isClientRole;
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'projects' | 'clients'>('projects');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | ProjectStatus>('');
  const [priorityFilter, setPriorityFilter] = useState<'' | PriorityLevel>('');
  const [departmentFilter, setDepartmentFilter] = useState('');

  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [projectDrawerOpen, setProjectDrawerOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<ProjectSummary | null>(null);
  const [projectFormError, setProjectFormError] = useState<ParsedApiError | null>(null);

  const [clientDrawerOpen, setClientDrawerOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [clientFormError, setClientFormError] = useState<ParsedApiError | null>(null);
  const [linkingClient, setLinkingClient] = useState<Client | null>(null);
  const [selectedClientUserId, setSelectedClientUserId] = useState('');
  const [linkError, setLinkError] = useState<ParsedApiError | null>(null);

  const [memberEmployeeId, setMemberEmployeeId] = useState('');
  const [memberDepartmentFilter, setMemberDepartmentFilter] = useState('');
  const [memberRole, setMemberRole] = useState<ProjectMemberRole>('Member');
  const [detailError, setDetailError] = useState<ParsedApiError | null>(null);
  const [detailSuccess, setDetailSuccess] = useState<string | null>(null);
  const [milestoneFormError, setMilestoneFormError] = useState<ParsedApiError | null>(null);
  const [reviewFeedbackById, setReviewFeedbackById] = useState<Record<string, string>>({});
  const [collapsedWorkListIds, setCollapsedWorkListIds] = useState<Record<string, boolean>>({});

  const projectsQuery = useQuery({
    queryKey: ['projects', page, search, statusFilter, priorityFilter, departmentFilter],
    queryFn: () =>
      projectsApi.listProjects({
        page,
        pageSize: 12,
        search: search.trim() || undefined,
        status: statusFilter || undefined,
        priority: priorityFilter || undefined,
        departmentId: departmentFilter || undefined,
      }),
    enabled: tab === 'projects',
  });

  const projectDetailQuery = useQuery({
    queryKey: ['project-detail', selectedProjectId],
    queryFn: () => projectsApi.getProject(selectedProjectId!),
    enabled: Boolean(selectedProjectId),
  });

  const projectWorkListsQuery = useQuery({
    queryKey: ['project-worklists', selectedProjectId],
    queryFn: () => tasksApi.listWorkLists({ projectId: selectedProjectId! }),
    enabled: Boolean(selectedProjectId) && !isClientRole,
  });

  const projectTasksQuery = useQuery({
    queryKey: ['project-tasks', selectedProjectId],
    queryFn: () => tasksApi.listTasks({ projectId: selectedProjectId!, page: 1, pageSize: 100 }),
    enabled: Boolean(selectedProjectId) && !isClientRole,
  });

  const clientsQuery = useQuery({
    queryKey: ['clients', 'all'],
    queryFn: () => projectsApi.listClients(true),
    enabled: canManageProjects && (tab === 'clients' || projectDrawerOpen),
  });

  const employeesQuery = useQuery({
    queryKey: ['employees', 'project-options'],
    queryFn: () =>
      workforceApi.listEmployees({ page: 1, pageSize: 100, employmentStatus: 'Active' }),
    enabled: canManageProjects && (projectDrawerOpen || Boolean(selectedProjectId)),
  });

  const departmentsQuery = useQuery({
    queryKey: ['departments', 'active'],
    queryFn: () => workforceApi.listDepartments(false),
    enabled: !isClientRole,
  });

  const companyQuery = useQuery({
    queryKey: ['workforce', 'company'],
    queryFn: workforceApi.getCompany,
    enabled: !isClientRole,
    retry: false,
  });

  const budgetCurrency = normalizeCurrencyCode(companyQuery.data?.currency);

  const clientRoleUsersQuery = useQuery({
    queryKey: ['auth-users', 'client-options'],
    queryFn: () => authApi.listUsers(1, 50),
    enabled: isAdmin && Boolean(linkingClient),
  });

  const projectForm = useForm<ProjectFormValues>({
    resolver: zodResolver(projectSchema) as never,
    defaultValues: {
      projectCode: '',
      name: '',
      description: '',
      location: '',
      departmentId: '',
      clientId: '',
      managerEmployeeId: '',
      startDate: '',
      endDate: '',
      priority: 'Medium',
      budget: 0,
    },
  });

  const clientForm = useForm<ClientFormValues>({
    resolver: zodResolver(clientSchema),
    defaultValues: {
      name: '',
      contactName: '',
      contactEmail: '',
      contactPhone: '',
      notes: '',
    },
  });

  const milestoneForm = useForm<MilestoneFormValues>({
    resolver: zodResolver(milestoneSchema),
    defaultValues: { name: '', description: '', dueDate: '' },
  });

  const saveProjectMutation = useMutation({
    mutationFn: (values: ProjectFormValues) => {
      const payload = {
        projectCode: values.projectCode,
        name: values.name,
        description: values.description?.trim() || null,
        location: values.location?.trim() || null,
        departmentId: values.departmentId || null,
        clientId: values.clientId || null,
        managerEmployeeId: values.managerEmployeeId || null,
        startDate: values.startDate || null,
        endDate: values.endDate || null,
        priority: values.priority,
        budget: isAdmin ? Number(values.budget) || 0 : (editingProject?.budget ?? 0),
      };
      return editingProject
        ? projectsApi.updateProject(editingProject.id, payload)
        : projectsApi.createProject(payload);
    },
    onSuccess: async (detail) => {
      await queryClient.invalidateQueries({ queryKey: ['projects'] });
      await queryClient.invalidateQueries({ queryKey: ['project-detail', detail.summary.id] });
      await queryClient.invalidateQueries({ queryKey: ['clients'] });
      setProjectFormError(null);
      setProjectDrawerOpen(false);
      setEditingProject(null);
      setSelectedProjectId(detail.summary.id);
    },
    onError: (err) => {
      setProjectFormError(parseApiError(err, 'Could not save project.'));
    },
  });

  const transitionMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ProjectStatus }) =>
      projectsApi.transitionProjectStatus(id, status),
    onSuccess: async (updated, vars) => {
      setDetailError(null);
      setDetailSuccess(
        `Project status upgraded to ${STATUS_BADGE[updated.status].label} · Progress is now ${updated.progressPercent}%.`,
      );
      await queryClient.invalidateQueries({ queryKey: ['projects'] });
      await queryClient.invalidateQueries({ queryKey: ['project-detail', vars.id] });
      await queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
    onError: (err) => {
      setDetailSuccess(null);
      setDetailError(parseApiError(err, 'Could not update project status.'));
    },
  });

  const addMemberMutation = useMutation({
    mutationFn: ({
      projectId,
      employeeId,
      role,
    }: {
      projectId: string;
      employeeId: string;
      role: ProjectMemberRole;
    }) => projectsApi.addProjectMember(projectId, employeeId, role),
    onSuccess: async (_, vars) => {
      setDetailError(null);
      setMemberEmployeeId('');
      await queryClient.invalidateQueries({ queryKey: ['projects'] });
      await queryClient.invalidateQueries({ queryKey: ['project-detail', vars.projectId] });
    },
    onError: (err) => {
      setDetailError(parseApiError(err, 'Could not add project member.'));
    },
  });

  const removeMemberMutation = useMutation({
    mutationFn: ({ projectId, memberId }: { projectId: string; memberId: string }) =>
      projectsApi.removeProjectMember(projectId, memberId),
    onSuccess: async (_, vars) => {
      setDetailError(null);
      await queryClient.invalidateQueries({ queryKey: ['projects'] });
      await queryClient.invalidateQueries({ queryKey: ['project-detail', vars.projectId] });
    },
    onError: (err) => {
      setDetailError(parseApiError(err, 'Could not remove project member.'));
    },
  });

  const createMilestoneMutation = useMutation({
    mutationFn: ({ projectId, values }: { projectId: string; values: MilestoneFormValues }) =>
      projectsApi.createMilestone(projectId, {
        name: values.name,
        description: values.description?.trim() || null,
        dueDate: values.dueDate || null,
      }),
    onSuccess: async (_, vars) => {
      setMilestoneFormError(null);
      milestoneForm.reset({ name: '', description: '', dueDate: '' });
      await queryClient.invalidateQueries({ queryKey: ['projects'] });
      await queryClient.invalidateQueries({ queryKey: ['project-detail', vars.projectId] });
    },
    onError: (err) => {
      setMilestoneFormError(parseApiError(err, 'Could not create milestone.'));
    },
  });

  const updateMilestoneMutation = useMutation({
    mutationFn: ({
      projectId,
      milestone,
      status,
    }: {
      projectId: string;
      milestone: Milestone;
      status: MilestoneStatus;
    }) =>
      projectsApi.updateMilestone(projectId, milestone.id, {
        name: milestone.name,
        description: milestone.description,
        dueDate: milestone.dueDate,
        status,
      }),
    onSuccess: async (_, vars) => {
      setDetailError(null);
      setDetailSuccess(
        vars.status === 'Completed'
          ? 'Milestone completed — Project progress & status updated automatically.'
          : `Milestone moved to ${MILESTONE_BADGE[vars.status].label} — Project status updated if applicable.`,
      );
      await queryClient.invalidateQueries({ queryKey: ['projects'] });
      await queryClient.invalidateQueries({ queryKey: ['project-detail', vars.projectId] });
      await queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
    onError: (err) => {
      setDetailSuccess(null);
      setDetailError(parseApiError(err, 'Could not update milestone status.'));
    },
  });

  const clientReviewMutation = useMutation({
    mutationFn: ({
      projectId,
      milestoneId,
      approved,
      feedback,
    }: {
      projectId: string;
      milestoneId: string;
      approved: boolean;
      feedback?: string;
    }) => projectsApi.reviewMilestoneByClient(projectId, milestoneId, approved, feedback),
    onSuccess: async (_, vars) => {
      setDetailError(null);
      await queryClient.invalidateQueries({ queryKey: ['project-detail', vars.projectId] });
    },
    onError: (err) => {
      setDetailError(parseApiError(err, 'Could not submit milestone review.'));
    },
  });

  const saveClientMutation = useMutation({
    mutationFn: (values: ClientFormValues) => {
      const payload = {
        name: values.name,
        contactName: values.contactName?.trim() || null,
        contactEmail: values.contactEmail?.trim() || null,
        contactPhone: values.contactPhone?.trim() || null,
        notes: values.notes?.trim() || null,
      };
      return editingClient
        ? projectsApi.updateClient(editingClient.id, payload)
        : projectsApi.createClient(payload);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['clients'] });
      setClientFormError(null);
      setClientDrawerOpen(false);
      setEditingClient(null);
    },
    onError: (err) => {
      setClientFormError(parseApiError(err, 'Could not save client organization.'));
    },
  });

  const linkClientUserMutation = useMutation({
    mutationFn: ({ clientId, userId }: { clientId: string; userId: string }) =>
      projectsApi.linkClientUser(clientId, userId),
    onSuccess: async () => {
      setLinkError(null);
      setSelectedClientUserId('');
      await queryClient.invalidateQueries({ queryKey: ['clients'] });
    },
    onError: (err) => {
      setLinkError(parseApiError(err, 'Could not link client user.'));
    },
  });

  const unlinkClientUserMutation = useMutation({
    mutationFn: ({ clientId, userId }: { clientId: string; userId: string }) =>
      projectsApi.unlinkClientUser(clientId, userId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['clients'] });
    },
  });

  function openCreateProject() {
    setEditingProject(null);
    setProjectFormError(null);
    projectForm.reset({
      projectCode: '',
      name: '',
      description: '',
      location: '',
      departmentId: '',
      clientId: '',
      managerEmployeeId: '',
      startDate: '',
      endDate: '',
      priority: 'Medium',
      budget: 0,
    });
    setProjectDrawerOpen(true);
  }

  function openEditProject(project: ProjectSummary) {
    setEditingProject(project);
    setProjectFormError(null);
    projectForm.reset({
      projectCode: project.projectCode,
      name: project.name,
      description: project.description ?? '',
      location: project.location ?? '',
      departmentId: project.departmentId ?? '',
      clientId: project.clientId ?? '',
      managerEmployeeId: project.managerEmployeeId ?? '',
      startDate: project.startDate ?? '',
      endDate: project.endDate ?? '',
      priority: project.priority,
      budget: project.budget ?? 0,
    });
    setProjectDrawerOpen(true);
  }

  function openCreateClient() {
    setEditingClient(null);
    setClientFormError(null);
    clientForm.reset({
      name: '',
      contactName: '',
      contactEmail: '',
      contactPhone: '',
      notes: '',
    });
    setClientDrawerOpen(true);
  }

  function openEditClient(client: Client) {
    setEditingClient(client);
    setClientFormError(null);
    clientForm.reset({
      name: client.name,
      contactName: client.contactName ?? '',
      contactEmail: client.contactEmail ?? '',
      contactPhone: client.contactPhone ?? '',
      notes: client.notes ?? '',
    });
    setClientDrawerOpen(true);
  }

  const paged = projectsQuery.data;
  const projects = paged?.items ?? [];
  const totalPages = paged ? Math.max(1, Math.ceil(paged.totalCount / paged.pageSize)) : 1;
  const detail = projectDetailQuery.data;
  const clients = clientsQuery.data ?? [];
  const activeEmployees = employeesQuery.data?.items ?? [];
  const selectedFormDepartmentId = projectForm.watch('departmentId');
  const allProjectManagers = activeEmployees.filter(
    (emp) => emp.userRole === 'ProjectManager',
  );
  const deptProjectManagers = selectedFormDepartmentId
    ? allProjectManagers.filter((emp) => emp.departmentId === selectedFormDepartmentId)
    : allProjectManagers;
  const unassignedDeptProjectManagers = selectedFormDepartmentId
    ? allProjectManagers.filter((emp) => !emp.departmentId)
    : [];
  const projectManagerOptions =
    selectedFormDepartmentId && deptProjectManagers.length > 0
      ? deptProjectManagers
      : selectedFormDepartmentId
        ? []
        : allProjectManagers;
  const departments = departmentsQuery.data ?? [];
  const filteredMemberEmployees = memberDepartmentFilter
    ? activeEmployees.filter((e) => e.departmentId === memberDepartmentFilter)
    : activeEmployees;
  const clientUsers = (clientRoleUsersQuery.data?.items ?? []).filter((u) =>
    u.roles.includes('Client'),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Projects"
        description={
          isClientRole
            ? 'Authorized visibility into your shared construction projects, progress, and milestone approvals.'
            : 'Manage construction packages, client portals, authorized project rosters, and milestones.'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canManageProjects && tab === 'projects' && (
              <Button variant="primary" size="sm" onClick={openCreateProject}>
                <Plus className="h-3.5 w-3.5" />
                New Project
              </Button>
            )}
            {canManageProjects && tab === 'clients' && (
              <Button variant="primary" size="sm" onClick={openCreateClient}>
                <Plus className="h-3.5 w-3.5" />
                New Client
              </Button>
            )}
            {canManageProjects && (
              <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-white p-1">
                <button
                  type="button"
                  onClick={() => setTab('projects')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    tab === 'projects'
                      ? 'bg-[#0D9488] text-white'
                      : 'text-[#64748B] hover:text-[#172B4D]'
                  }`}
                >
                  Projects
                </button>
                <button
                  type="button"
                  onClick={() => setTab('clients')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    tab === 'clients'
                      ? 'bg-[#0D9488] text-white'
                      : 'text-[#64748B] hover:text-[#172B4D]'
                  }`}
                >
                  <Building2 className="h-3.5 w-3.5" />
                  Clients
                </button>
              </div>
            )}
            {tab === 'projects' && (
              <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-white p-1">
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    viewMode === 'table'
                      ? 'bg-[#0D9488] text-white'
                      : 'text-[#64748B] hover:text-[#172B4D]'
                  }`}
                >
                  <List className="h-3.5 w-3.5" />
                  Table
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('cards')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    viewMode === 'cards'
                      ? 'bg-[#0D9488] text-white'
                      : 'text-[#64748B] hover:text-[#172B4D]'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  Cards
                </button>
              </div>
            )}
          </div>
        }
      />

      {tab === 'clients' && canManageProjects ? (
        <>
          {clientsQuery.isLoading ? (
            <LoadingState message="Loading client organizations..." />
          ) : clientsQuery.isError ? (
            <ErrorState
              title="Could not load clients"
              message={parseApiError(clientsQuery.error).detail}
              onRetry={() => void clientsQuery.refetch()}
            />
          ) : clients.length === 0 ? (
            <EmptyState
              title="No client organizations yet"
              description="Add a client organization and link Client-role portal accounts to share project milestones."
              action={
                <Button variant="primary" size="sm" onClick={openCreateClient}>
                  <Plus className="h-3.5 w-3.5" />
                  Add First Client
                </Button>
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {clients.map((client) => (
                <Card key={client.id} className="flex flex-col justify-between p-5">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-semibold text-[#172B4D]">{client.name}</h3>
                        <p className="text-xs text-[#64748B]">
                          {client.contactName ?? 'No primary contact'} ·{' '}
                          {client.contactEmail ?? 'No email'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="navy">{client.projectCount} projects</Badge>
                        <Badge variant={client.status === 'Active' ? 'success' : 'neutral'}>
                          {client.status}
                        </Badge>
                      </div>
                    </div>

                    {client.notes && (
                      <p className="mt-2.5 text-xs text-[#64748B]">{client.notes}</p>
                    )}

                    <div className="mt-4 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                      <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                        <span>Portal User Accounts ({client.linkedUsers.length})</span>
                      </div>
                      {client.linkedUsers.length === 0 ? (
                        <p className="mt-1.5 text-xs text-[#64748B]">
                          No Client user accounts linked yet.
                        </p>
                      ) : (
                        <div className="mt-2 divide-y divide-[#E2E8F0]">
                          {client.linkedUsers.map((lu) => (
                            <div
                              key={lu.id}
                              className="flex items-center justify-between gap-2 py-1.5 text-xs"
                            >
                              <div>
                                <span className="font-semibold text-[#172B4D]">{lu.fullName}</span>{' '}
                                <span className="text-[#64748B]">({lu.email})</span>
                              </div>
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() =>
                                  unlinkClientUserMutation.mutate({
                                    clientId: client.id,
                                    userId: lu.userId,
                                  })
                                }
                              >
                                Unlink
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex justify-end gap-2 border-t border-[#E2E8F0] pt-3">
                    <Button variant="secondary" size="sm" onClick={() => openEditClient(client)}>
                      <Pencil className="h-3 w-3" />
                      Edit
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        setLinkError(null);
                        setSelectedClientUserId('');
                        setLinkingClient(client);
                      }}
                    >
                      <Link2 className="h-3 w-3" />
                      Link Client User
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <Card className="p-4">
            <div className="grid gap-3 md:grid-cols-12">
              <div className={`relative ${isClientRole ? 'md:col-span-6' : 'md:col-span-4'}`}>
                <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#64748B]" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search by project code, name, client, or location..."
                  className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] py-2 pr-3 pl-9 text-sm text-[#172B4D] outline-none focus:border-[#0D9488] focus:bg-white"
                />
              </div>

              {!isClientRole && (
                <div className="md:col-span-2">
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
              )}

              <div className="md:col-span-3">
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value as '' | ProjectStatus);
                    setPage(1);
                  }}
                  aria-label="Filter by project status"
                  className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
                >
                  <option value="">All Statuses</option>
                  <option value="Planning">Planning</option>
                  <option value="Active">Active</option>
                  <option value="OnHold">On Hold</option>
                  <option value="Completed">Completed</option>
                  <option value="Cancelled">Cancelled</option>
                  {!isClientRole && <option value="Archived">Archived</option>}
                </select>
              </div>

              <div className="md:col-span-3">
                <select
                  value={priorityFilter}
                  onChange={(e) => {
                    setPriorityFilter(e.target.value as '' | PriorityLevel);
                    setPage(1);
                  }}
                  aria-label="Filter by project priority"
                  className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
                >
                  <option value="">All Priorities</option>
                  <option value="Critical">Critical</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </div>
            </div>
          </Card>

          {projectsQuery.isLoading ? (
            <LoadingState message="Loading authorized projects..." />
          ) : projectsQuery.isError ? (
            <ErrorState
              title="Could not load projects"
              message={parseApiError(projectsQuery.error).detail}
              onRetry={() => void projectsQuery.refetch()}
            />
          ) : projects.length === 0 ? (
            <EmptyState
              title="No authorized projects found"
              description={
                canManageProjects
                  ? 'Create a construction project or adjust your search filters.'
                  : 'No projects are currently assigned or shared with your account.'
              }
              action={
                canManageProjects ? (
                  <Button variant="primary" size="sm" onClick={openCreateProject}>
                    <Plus className="h-3.5 w-3.5" />
                    Create First Project
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setSearch('');
                      setStatusFilter('');
                      setPriorityFilter('');
                      setPage(1);
                    }}
                  >
                    Clear filters
                  </Button>
                )
              }
            />
          ) : viewMode === 'table' ? (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#64748B]">
                    <tr>
                      <th className="px-5 py-3">Project</th>
                      <th className="px-4 py-3">Client &amp; Site</th>
                      <th className="px-4 py-3">Manager</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Priority</th>
                      <th className="px-4 py-3">Progress</th>
                      {canViewBudget && <th className="px-4 py-3 text-right">Budget</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {projects.map((project) => {
                      const statusMeta = STATUS_BADGE[project.status];
                      return (
                        <tr
                          key={project.id}
                          onClick={() => {
                            setDetailError(null);
                            setMemberDepartmentFilter(project.departmentId ?? '');
                            setSelectedProjectId(project.id);
                          }}
                          className="cursor-pointer transition-colors hover:bg-[#F8FAFC]"
                        >
                          <td className="px-5 py-3.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="tabular-nums text-xs font-semibold text-[#0D9488]">
                                {project.projectCode}
                              </span>
                              {project.departmentName && (
                                <Badge variant="teal">{project.departmentName}</Badge>
                              )}
                            </div>
                            <div className="font-semibold text-[#172B4D]">{project.name}</div>
                          </td>
                          <td className="px-4 py-3.5 text-xs">
                            <div className="font-medium text-[#172B4D]">
                              {project.clientName ?? 'Internal'}
                            </div>
                            <div className="text-[#64748B]">{project.location ?? 'Site TBD'}</div>
                          </td>
                          <td className="px-4 py-3.5 text-xs text-[#172B4D]">
                            {project.managerName ?? 'Unassigned'}
                          </td>
                          <td className="px-4 py-3.5">
                            <Badge variant={statusMeta.variant} dot>
                              {statusMeta.label}
                            </Badge>
                          </td>
                          <td className="px-4 py-3.5">
                            <Badge variant={PRIORITY_BADGE[project.priority]}>
                              {project.priority}
                            </Badge>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="w-36 space-y-1">
                              <div className="flex items-center gap-2">
                                <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#F8FAFC] ring-1 ring-[#E2E8F0]">
                                  <div
                                    className={`h-full rounded-full transition-all ${
                                      project.progressPercent >= 100
                                        ? 'bg-emerald-500'
                                        : 'bg-[#0D9488]'
                                    }`}
                                    style={{ width: `${project.progressPercent}%` }}
                                  />
                                </div>
                                <span className="tabular-nums text-xs font-semibold text-[#172B4D]">
                                  {project.progressPercent}%
                                </span>
                              </div>
                              <div className="tabular-nums text-[10px] text-[#64748B]">
                                {project.completedMilestoneCount}/{project.milestoneCount} ms ·{' '}
                                {project.completedTaskCount ?? 0}/{project.taskCount ?? 0} tasks
                              </div>
                            </div>
                          </td>
                          {canViewBudget && (
                            <td className="tabular-nums px-4 py-3.5 text-right text-xs font-semibold text-[#172B4D]">
                              {formatBudget(project.budget, budgetCurrency)}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {projects.map((project) => {
                const statusMeta = STATUS_BADGE[project.status];
                return (
                  <Card
                    key={project.id}
                    className="flex flex-col justify-between p-5 transition-colors hover:border-[#0D9488]"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="tabular-nums text-xs font-semibold text-[#0D9488]">
                          {project.projectCode}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <Badge variant={PRIORITY_BADGE[project.priority]}>
                            {project.priority}
                          </Badge>
                          <Badge variant={statusMeta.variant} dot>
                            {statusMeta.label}
                          </Badge>
                        </div>
                      </div>
                      <h3 className="mt-2 text-base font-semibold text-[#172B4D]">
                        {project.name}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs text-[#64748B]">
                        {project.description ?? 'No description provided.'}
                      </p>

                      <div className="mt-4 space-y-1.5 text-xs text-[#64748B]">
                        <div className="flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5" />
                          <span>{project.location ?? 'Location TBD'}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <UserCheck className="h-3.5 w-3.5" />
                          <span>
                            PM: {project.managerName ?? 'Unassigned'}
                            {!isClientRole ? ` · ${project.activeMemberCount} members` : ''}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-5 border-t border-[#E2E8F0] pt-4">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#64748B]">Milestone Progress</span>
                        <span className="tabular-nums font-semibold text-[#172B4D]">
                          {project.progressPercent}%
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#F8FAFC] ring-1 ring-[#E2E8F0]">
                        <div
                          className="h-full rounded-full bg-[#0D9488]"
                          style={{ width: `${project.progressPercent}%` }}
                        />
                      </div>
                      <div className="mt-3 flex items-center justify-between">
                        <span className="tabular-nums text-xs font-semibold text-[#172B4D]">
                          {canViewBudget && project.budget !== null
                            ? `Budget: ${formatBudget(project.budget, budgetCurrency)}`
                            : `${project.completedMilestoneCount}/${project.milestoneCount} done`}
                        </span>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setDetailError(null);
                            setSelectedProjectId(project.id);
                          }}
                        >
                          Details &amp; Milestones ({project.milestoneCount})
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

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

      {/* Project Detail, Members & Milestones Drawer */}
      <DetailDrawer
        open={Boolean(selectedProjectId)}
        title={detail?.summary.name ?? 'Project Details'}
        subtitle={detail?.summary.projectCode}
        onClose={() => {
          setSelectedProjectId(null);
          setDetailSuccess(null);
        }}
      >
        {projectDetailQuery.isLoading ? (
          <LoadingState message="Loading project details..." />
        ) : projectDetailQuery.isError ? (
          <ErrorState
            title="Could not open project"
            message={parseApiError(projectDetailQuery.error).detail}
            onRetry={() => void projectDetailQuery.refetch()}
          />
        ) : detail ? (
          <div className="space-y-6">
            {detailSuccess && (
              <div
                role="status"
                className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800"
              >
                {detailSuccess}
              </div>
            )}
            {detailError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
                <div className="font-semibold">{detailError.title}</div>
                <div>{detailError.detail}</div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                <Badge variant={STATUS_BADGE[detail.summary.status].variant} dot>
                  {STATUS_BADGE[detail.summary.status].label}
                </Badge>
                <Badge variant={PRIORITY_BADGE[detail.summary.priority]}>
                  {detail.summary.priority} Priority
                </Badge>
                {canViewBudget && detail.summary.budget !== null && (
                  <Badge variant="navy">{formatBudget(detail.summary.budget, budgetCurrency)}</Badge>
                )}
              </div>
              {canManageProjects && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => openEditProject(detail.summary)}
                >
                  <Pencil className="h-3 w-3" />
                  Edit
                </Button>
              )}
            </div>

            {detail.summary.description && (
              <p className="text-sm leading-relaxed text-[#64748B]">{detail.summary.description}</p>
            )}

            <dl className="grid grid-cols-2 gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs">
              <div>
                <dt className="text-[#64748B]">Department</dt>
                <dd className="mt-0.5 font-semibold text-[#172B4D]">
                  {detail.summary.departmentName ?? 'Unassigned'}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Client</dt>
                <dd className="mt-0.5 font-semibold text-[#172B4D]">
                  {detail.summary.clientName ?? 'Internal'}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Project Manager</dt>
                <dd className="mt-0.5 font-semibold text-[#172B4D]">
                  {detail.summary.managerName ?? 'Unassigned'}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Site Location</dt>
                <dd className="mt-0.5 font-semibold text-[#172B4D]">
                  {detail.summary.location ?? 'Site TBD'}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Timeline</dt>
                <dd className="tabular-nums mt-0.5 font-semibold text-[#172B4D]">
                  {detail.summary.startDate ?? 'TBD'} → {detail.summary.endDate ?? 'TBD'}
                </dd>
              </div>
            </dl>

            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#172B4D]">Project Progress</span>
                <span className="tabular-nums font-bold text-[#0D9488]">
                  {detail.summary.progressPercent}%
                </span>
              </div>
              <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-white ring-1 ring-[#E2E8F0]">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    detail.summary.progressPercent >= 100 ? 'bg-emerald-500' : 'bg-[#0D9488]'
                  }`}
                  style={{ width: `${detail.summary.progressPercent}%` }}
                />
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
                <span className="tabular-nums">
                  {detail.summary.completedMilestoneCount}/{detail.summary.milestoneCount} milestones ·{' '}
                  {detail.summary.completedTaskCount ?? 0}/{detail.summary.taskCount ?? 0} tasks
                </span>
                {!isClientRole && (
                  <span className="tabular-nums">
                    {detail.summary.activeMemberCount} members assigned
                  </span>
                )}
              </div>
            </div>

            {canManageProjects && detail.summary.allowedNextStatuses.length > 0 && (
              <div>
                <div className="text-xs font-semibold text-[#172B4D]">
                  Transition Project Status &amp; Progress
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {detail.summary.allowedNextStatuses.map((nextStatus) => {
                    const isUpgrade = nextStatus === 'Active' || nextStatus === 'Completed';
                    const buttonLabel =
                      nextStatus === 'Active'
                        ? 'Start / Upgrade to Active'
                        : nextStatus === 'Completed'
                          ? 'Complete Project (100%)'
                          : `Move to ${STATUS_BADGE[nextStatus].label}`;

                    return (
                      <Button
                        key={nextStatus}
                        variant={isUpgrade ? 'primary' : 'secondary'}
                        size="sm"
                        disabled={transitionMutation.isPending}
                        onClick={() =>
                          transitionMutation.mutate({
                            id: detail.summary.id,
                            status: nextStatus,
                          })
                        }
                      >
                        {buttonLabel}
                      </Button>
                    );
                  })}
                </div>
                <p className="mt-1.5 text-[11px] text-[#64748B]">
                  Completing milestones or Kanban tasks also increases progress and auto-upgrades
                  status (Planning → Active → Completed).
                </p>
              </div>
            )}

            {!isClientRole && (
              <div className="space-y-3 border-t border-[#E2E8F0] pt-4">
                <h3 className="text-sm font-semibold text-[#172B4D]">
                  Authorized Project Members ({detail.members.length})
                </h3>

                {detail.members.length === 0 ? (
                  <p className="text-xs text-[#64748B]">No active members assigned yet.</p>
                ) : (
                  <div className="divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0]">
                    {detail.members.map((member) => (
                      <div
                        key={member.id}
                        className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <div className="font-semibold text-[#172B4D]">
                            {member.employeeName}{' '}
                            <span className="tabular-nums font-normal text-[#0D9488]">
                              ({member.employeeCode})
                            </span>
                          </div>
                          <div className="text-[#64748B]">
                            {member.projectRole} · {member.designation}
                          </div>
                        </div>
                        {canManageProjects && (
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={removeMemberMutation.isPending}
                            onClick={() =>
                              removeMemberMutation.mutate({
                                projectId: detail.summary.id,
                                memberId: member.id,
                              })
                            }
                          >
                            <Trash2 className="h-3 w-3" />
                            Remove
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {canManageProjects && (
                  <div className="space-y-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                      Add Employee by Department
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <select
                        value={memberDepartmentFilter}
                        onChange={(e) => {
                          setMemberDepartmentFilter(e.target.value);
                          setMemberEmployeeId('');
                        }}
                        aria-label="Filter employees by department"
                        className="min-w-[160px] rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs text-[#172B4D] outline-none focus:border-[#0D9488]"
                      >
                        <option value="">All Departments ({activeEmployees.length})</option>
                        {departments.map((d) => {
                          const count = activeEmployees.filter(
                            (emp) => emp.departmentId === d.id,
                          ).length;
                          return (
                            <option key={d.id} value={d.id}>
                              {d.name} ({count})
                            </option>
                          );
                        })}
                      </select>
                      <select
                        value={memberEmployeeId}
                        onChange={(e) => setMemberEmployeeId(e.target.value)}
                        className="min-w-[200px] flex-1 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs text-[#172B4D] outline-none focus:border-[#0D9488]"
                      >
                        <option value="">
                          {filteredMemberEmployees.length === 0
                            ? 'No active employees in department'
                            : 'Select employee...'}
                        </option>
                        {filteredMemberEmployees.map((emp) => (
                          <option key={emp.id} value={emp.id}>
                            {emp.fullName} ({emp.employeeCode}) — {emp.designation}
                            {emp.managerName ? ` · Under: ${emp.managerName}` : ''}
                          </option>
                        ))}
                      </select>
                      <select
                        value={memberRole}
                        onChange={(e) => setMemberRole(e.target.value as ProjectMemberRole)}
                        className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs text-[#172B4D] outline-none focus:border-[#0D9488]"
                      >
                        <option value="Manager">Manager</option>
                        <option value="Lead">Lead</option>
                        <option value="Engineer">Engineer</option>
                        <option value="Supervisor">Supervisor</option>
                        <option value="Member">Member</option>
                        <option value="Observer">Observer</option>
                      </select>
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={!memberEmployeeId || addMemberMutation.isPending}
                        onClick={() =>
                          addMemberMutation.mutate({
                            projectId: detail.summary.id,
                            employeeId: memberEmployeeId,
                            role: memberRole,
                          })
                        }
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        Add
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {!isClientRole && (() => {
              const workLists = projectWorkListsQuery.data ?? [];
              const projectTasks = projectTasksQuery.data?.items ?? [];
              const ungroupedTasks = projectTasks.filter(
                (t) => !t.workListId || !workLists.some((wl) => wl.id === t.workListId),
              );
              const isLoadingWork =
                projectWorkListsQuery.isLoading || projectTasksQuery.isLoading;

              return (
                <div className="space-y-3 border-t border-[#E2E8F0] pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Layers className="h-4 w-4 text-[#0D9488]" />
                      <h3 className="text-sm font-semibold text-[#172B4D]">
                        Work Lists &amp; Tasks ({workLists.length} {workLists.length === 1 ? 'list' : 'lists'} · {projectTasks.length} {projectTasks.length === 1 ? 'task' : 'tasks'})
                      </h3>
                    </div>
                    <Link
                      to="/tasks"
                      className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] px-2.5 py-1 text-[11px] font-semibold text-[#0D9488] transition-colors hover:border-[#0D9488] hover:bg-[#F0FDFA]"
                    >
                      Open Tasks Board
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>

                  {isLoadingWork ? (
                    <p className="text-xs text-[#64748B]">Loading work lists and tasks...</p>
                  ) : workLists.length === 0 && projectTasks.length === 0 ? (
                    <p className="text-xs text-[#64748B]">
                      No work lists or tasks created for this project yet. Open Tasks Board to add work lists and tasks.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {workLists.map((wl) => {
                        const wlTasks = projectTasks.filter((t) => t.workListId === wl.id);
                        const isCollapsed = Boolean(collapsedWorkListIds[wl.id]);

                        return (
                          <div
                            key={wl.id}
                            className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setCollapsedWorkListIds((prev) => ({
                                  ...prev,
                                  [wl.id]: !prev[wl.id],
                                }))
                              }
                              className="flex w-full cursor-pointer items-center justify-between gap-3 bg-[#F8FAFC] px-3.5 py-2.5 text-left hover:bg-[#F1F5F9]"
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                {isCollapsed ? (
                                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#64748B]" />
                                ) : (
                                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#0D9488]" />
                                )}
                                <span className="truncate text-xs font-bold text-[#172B4D]">
                                  {wl.name}
                                </span>
                                <span className="tabular-nums rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#64748B] ring-1 ring-[#E2E8F0]">
                                  {wlTasks.length} {wlTasks.length === 1 ? 'task' : 'tasks'}
                                </span>
                              </div>
                              <div className="flex shrink-0 items-center gap-2">
                                <div className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-[#E2E8F0] sm:block">
                                  <div
                                    className={`h-full rounded-full ${
                                      wl.progressPercent >= 100 ? 'bg-emerald-500' : 'bg-[#0D9488]'
                                    }`}
                                    style={{ width: `${wl.progressPercent}%` }}
                                  />
                                </div>
                                <span className="tabular-nums text-[11px] font-semibold text-[#172B4D]">
                                  {wl.completedTaskCount}/{wl.taskCount} ({wl.progressPercent}%)
                                </span>
                              </div>
                            </button>

                            {!isCollapsed && (
                              <div className="divide-y divide-[#E2E8F0] border-t border-[#E2E8F0]">
                                {wlTasks.length === 0 ? (
                                  <div className="px-3.5 py-2.5 text-xs text-[#64748B]">
                                    No tasks inside this work list yet.
                                  </div>
                                ) : (
                                  wlTasks.map((task) => {
                                    const stBadge = TASK_STATUS_BADGE[task.status];
                                    return (
                                      <div
                                        key={task.id}
                                        className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                                      >
                                        <div className="min-w-0 flex-1">
                                          <div className="font-semibold text-[#172B4D]">
                                            {task.title}
                                          </div>
                                          <div className="mt-0.5 text-[11px] text-[#64748B]">
                                            {task.assignedToName
                                              ? `Assigned: ${task.assignedToName}`
                                              : 'Unassigned'}
                                            {task.dueDate ? ` · Due: ${task.dueDate}` : ''}
                                          </div>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          <Badge variant={PRIORITY_BADGE[task.priority]}>
                                            {task.priority}
                                          </Badge>
                                          <Badge variant={stBadge.variant}>{stBadge.label}</Badge>
                                          {task.isVerified && (
                                            <Badge variant="success">
                                              <CheckCircle2 className="mr-0.5 h-3 w-3" />
                                              Verified
                                            </Badge>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {ungroupedTasks.length > 0 && (
                        <div className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white">
                          <div className="flex items-center justify-between bg-[#F8FAFC] px-3.5 py-2 text-xs font-semibold text-[#64748B]">
                            <span>General Tasks (No Work List)</span>
                            <span className="tabular-nums">{ungroupedTasks.length}</span>
                          </div>
                          <div className="divide-y divide-[#E2E8F0] border-t border-[#E2E8F0]">
                            {ungroupedTasks.map((task) => {
                              const stBadge = TASK_STATUS_BADGE[task.status];
                              return (
                                <div
                                  key={task.id}
                                  className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                                >
                                  <div className="min-w-0 flex-1">
                                    <div className="font-semibold text-[#172B4D]">{task.title}</div>
                                    <div className="mt-0.5 text-[11px] text-[#64748B]">
                                      {task.assignedToName
                                        ? `Assigned: ${task.assignedToName}`
                                        : 'Unassigned'}
                                      {task.dueDate ? ` · Due: ${task.dueDate}` : ''}
                                    </div>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <Badge variant={PRIORITY_BADGE[task.priority]}>
                                      {task.priority}
                                    </Badge>
                                    <Badge variant={stBadge.variant}>{stBadge.label}</Badge>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="space-y-3 border-t border-[#E2E8F0] pt-4">
              <h3 className="text-sm font-semibold text-[#172B4D]">
                Milestone Tracking ({detail.milestones.length})
              </h3>

              {detail.milestones.length === 0 ? (
                <p className="text-xs text-[#64748B]">No milestones created for this project yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {detail.milestones.map((m) => {
                    const badgeMeta = MILESTONE_BADGE[m.status];
                    return (
                      <div
                        key={m.id}
                        className="space-y-2 rounded-lg border border-[#E2E8F0] bg-white p-3.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2">
                            {m.status === 'Completed' ? (
                              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                            ) : (
                              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#0D9488]" />
                            )}
                            <div>
                              <div className="text-xs font-semibold text-[#172B4D]">{m.name}</div>
                              {m.description && (
                                <p className="text-[11px] text-[#64748B]">{m.description}</p>
                              )}
                              <div className="tabular-nums text-[11px] text-[#64748B]">
                                Target: {m.dueDate ?? 'TBD'}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {m.clientApproved && <Badge variant="success">Client Approved</Badge>}
                            <Badge variant={badgeMeta.variant}>{badgeMeta.label}</Badge>
                          </div>
                        </div>

                        {m.clientFeedback && (
                          <p className="rounded bg-[#F8FAFC] px-2.5 py-1.5 text-[11px] text-[#172B4D]">
                            <strong>Client Feedback:</strong> {m.clientFeedback}
                          </p>
                        )}

                        {canManageProjects && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {(['Pending', 'InProgress', 'Completed', 'Cancelled'] as const).map(
                              (st) =>
                                st !== m.status && (
                                  <button
                                    key={st}
                                    type="button"
                                    disabled={updateMilestoneMutation.isPending}
                                    onClick={() =>
                                      updateMilestoneMutation.mutate({
                                        projectId: detail.summary.id,
                                        milestone: m,
                                        status: st,
                                      })
                                    }
                                    className="rounded border border-[#E2E8F0] px-2 py-0.5 text-[11px] font-medium text-[#64748B] hover:border-[#0D9488] hover:text-[#0D9488]"
                                  >
                                    Mark {MILESTONE_BADGE[st].label}
                                  </button>
                                ),
                            )}
                          </div>
                        )}

                        {isClientRole && (
                          <div className="space-y-2 border-t border-[#E2E8F0] pt-2">
                            <input
                              type="text"
                              value={reviewFeedbackById[m.id] ?? ''}
                              onChange={(e) =>
                                setReviewFeedbackById((prev) => ({
                                  ...prev,
                                  [m.id]: e.target.value,
                                }))
                              }
                              placeholder="Optional feedback or approval note..."
                              className="w-full rounded border border-[#E2E8F0] px-2.5 py-1 text-xs text-[#172B4D] outline-none focus:border-[#0D9488]"
                            />
                            <div className="flex gap-2">
                              <Button
                                variant="primary"
                                size="sm"
                                disabled={clientReviewMutation.isPending}
                                onClick={() =>
                                  clientReviewMutation.mutate({
                                    projectId: detail.summary.id,
                                    milestoneId: m.id,
                                    approved: true,
                                    feedback: reviewFeedbackById[m.id],
                                  })
                                }
                              >
                                <ThumbsUp className="h-3 w-3" />
                                Approve Milestone
                              </Button>
                              <Button
                                variant="secondary"
                                size="sm"
                                disabled={clientReviewMutation.isPending}
                                onClick={() =>
                                  clientReviewMutation.mutate({
                                    projectId: detail.summary.id,
                                    milestoneId: m.id,
                                    approved: false,
                                    feedback: reviewFeedbackById[m.id],
                                  })
                                }
                              >
                                Request Revision
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {canManageProjects && (
                <form
                  onSubmit={milestoneForm.handleSubmit((values) =>
                    createMilestoneMutation.mutate({ projectId: detail.summary.id, values }),
                  )}
                  className="space-y-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3"
                  noValidate
                >
                  <div className="text-xs font-semibold text-[#172B4D]">Add Milestone</div>
                  {milestoneFormError && (
                    <p className="text-xs text-rose-700">{milestoneFormError.detail}</p>
                  )}
                  <div className="grid gap-2 sm:grid-cols-3">
                    <input
                      type="text"
                      placeholder="Milestone name..."
                      {...milestoneForm.register('name')}
                      className="rounded border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs text-[#172B4D] outline-none focus:border-[#0D9488] sm:col-span-2"
                    />
                    <input
                      type="date"
                      {...milestoneForm.register('dueDate')}
                      className="rounded border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs text-[#172B4D] outline-none focus:border-[#0D9488]"
                    />
                  </div>
                  <div className="flex justify-end">
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      disabled={createMilestoneMutation.isPending}
                    >
                      <Plus className="h-3 w-3" />
                      Add Milestone
                    </Button>
                  </div>
                </form>
              )}
            </div>
          </div>
        ) : null}
      </DetailDrawer>

      {/* Create / Edit Project Drawer */}
      <DetailDrawer
        open={projectDrawerOpen}
        title={editingProject ? `Edit ${editingProject.projectCode}` : 'Create Project'}
        subtitle="Project Setup"
        onClose={() => setProjectDrawerOpen(false)}
      >
        <form
          onSubmit={projectForm.handleSubmit((values) => saveProjectMutation.mutate(values))}
          className="space-y-4"
          noValidate
        >
          {projectFormError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              <div className="font-semibold">{projectFormError.title}</div>
              <div>{projectFormError.detail}</div>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#172B4D]">Project Code</label>
              <input
                type="text"
                autoComplete="off"
                placeholder="WFH-204"
                {...projectForm.register('projectCode')}
                className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm uppercase text-[#172B4D] outline-none focus:border-[#0D9488]"
              />
              {projectForm.formState.errors.projectCode ? (
                <p className="mt-1 text-xs text-rose-700">
                  {projectForm.formState.errors.projectCode.message}
                </p>
              ) : (
                <p className="mt-1 text-[11px] text-[#64748B]">Unique identifier (e.g. WFH-204)</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172B4D]">Priority</label>
              <select
                {...projectForm.register('priority')}
                className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Critical">Critical</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172B4D]">Project Name</label>
            <input
              type="text"
              placeholder="North Grid Substation Upgrade"
              {...projectForm.register('name')}
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
            />
            {projectForm.formState.errors.name && (
              <p className="mt-1 text-xs text-rose-700">
                {projectForm.formState.errors.name.message}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172B4D]">Description</label>
            <textarea
              rows={3}
              placeholder="Scope of work, site boundaries, deliverables..."
              {...projectForm.register('description')}
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#172B4D]">Department</label>
              <select
                {...projectForm.register('departmentId', {
                  onChange: () => projectForm.setValue('managerEmployeeId', ''),
                })}
                className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
              >
                <option value="">All / No Specific Department</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.code})
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-[#64748B]">
                Filters Project Managers &amp; project tasks by department.
              </p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172B4D]">Project Manager</label>
              <select
                {...projectForm.register('managerEmployeeId')}
                className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
              >
                <option value="">
                  {allProjectManagers.length === 0
                    ? 'No Project Managers available'
                    : 'Unassigned'}
                </option>
                {projectManagerOptions.length > 0 && (
                  <optgroup
                    label={
                      selectedFormDepartmentId
                        ? 'Department Project Managers'
                        : 'Project Managers'
                    }
                  >
                    {projectManagerOptions.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.fullName} ({emp.employeeCode})
                        {!selectedFormDepartmentId && emp.departmentName
                          ? ` — ${emp.departmentName}`
                          : ''}
                      </option>
                    ))}
                  </optgroup>
                )}
                {selectedFormDepartmentId && unassignedDeptProjectManagers.length > 0 && (
                  <optgroup label="Unassigned Department PMs">
                    {unassignedDeptProjectManagers.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.fullName} ({emp.employeeCode}) — Unassigned Dept
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
              <p className="mt-1 text-[11px] text-[#64748B]">
                {selectedFormDepartmentId && deptProjectManagers.length === 0
                  ? 'No PM assigned to this department yet — assign one in Register & Users.'
                  : 'Only active Project Manager accounts are shown here.'}
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172B4D]">Client</label>
            <select
              {...projectForm.register('clientId')}
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
            >
              <option value="">Internal / No Client</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className={isAdmin ? '' : 'sm:col-span-2'}>
              <label className="block text-xs font-semibold text-[#172B4D]">Site Location</label>
              <input
                type="text"
                placeholder="Sector 4 Industrial Corridor"
                {...projectForm.register('location')}
                className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
              />
            </div>
            {isAdmin && (
              <div>
                <label className="block text-xs font-semibold text-[#172B4D]">
                  Budget ({budgetCurrency})
                </label>
                <input
                  type="number"
                  min={0}
                  step="100"
                  {...projectForm.register('budget')}
                  className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
                />
                {projectForm.formState.errors.budget ? (
                  <p className="mt-1 text-xs text-rose-700">
                    {projectForm.formState.errors.budget.message}
                  </p>
                ) : (
                  <p className="mt-1 text-[11px] text-[#64748B]">
                    Visible only to Admin &amp; Client.
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#172B4D]">Start Date</label>
              <input
                type="date"
                {...projectForm.register('startDate')}
                className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172B4D]">End Date</label>
              <input
                type="date"
                {...projectForm.register('endDate')}
                className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
              />
              {projectForm.formState.errors.endDate && (
                <p className="mt-1 text-xs text-rose-700">
                  {projectForm.formState.errors.endDate.message}
                </p>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setProjectDrawerOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={saveProjectMutation.isPending}
            >
              {saveProjectMutation.isPending
                ? 'Saving...'
                : editingProject
                  ? 'Save Changes'
                  : 'Create Project'}
            </Button>
          </div>
        </form>
      </DetailDrawer>

      {/* Create / Edit Client Drawer */}
      <DetailDrawer
        open={clientDrawerOpen}
        title={editingClient ? `Edit ${editingClient.name}` : 'New Client Organization'}
        subtitle="Client Portal"
        onClose={() => setClientDrawerOpen(false)}
      >
        <form
          onSubmit={clientForm.handleSubmit((values) => saveClientMutation.mutate(values))}
          className="space-y-4"
          noValidate
        >
          {clientFormError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              <div className="font-semibold">{clientFormError.title}</div>
              <div>{clientFormError.detail}</div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#172B4D]">
              Client Organization Name
            </label>
            <input
              type="text"
              placeholder="Metro Power Utilities Ltd."
              {...clientForm.register('name')}
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
            />
            {clientForm.formState.errors.name && (
              <p className="mt-1 text-xs text-rose-700">
                {clientForm.formState.errors.name.message}
              </p>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#172B4D]">Contact Name</label>
              <input
                type="text"
                placeholder="Sandeep Rao"
                {...clientForm.register('contactName')}
                className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172B4D]">Contact Phone</label>
              <input
                type="text"
                placeholder="+91 98200 55441"
                {...clientForm.register('contactPhone')}
                className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172B4D]">Contact Email</label>
            <input
              type="email"
              placeholder="projects@metropower.com"
              {...clientForm.register('contactEmail')}
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
            />
            {clientForm.formState.errors.contactEmail && (
              <p className="mt-1 text-xs text-rose-700">
                {clientForm.formState.errors.contactEmail.message}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172B4D]">Notes</label>
            <textarea
              rows={3}
              placeholder="Contract notes or client reporting preferences..."
              {...clientForm.register('notes')}
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setClientDrawerOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={saveClientMutation.isPending}
            >
              {saveClientMutation.isPending ? 'Saving...' : 'Save Client'}
            </Button>
          </div>
        </form>
      </DetailDrawer>

      {/* Link Client Portal User Drawer */}
      <DetailDrawer
        open={Boolean(linkingClient)}
        title={`Link User to ${linkingClient?.name ?? 'Client'}`}
        subtitle="Client Portal Access"
        onClose={() => setLinkingClient(null)}
      >
        <div className="space-y-4">
          {linkError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              <div className="font-semibold">{linkError.title}</div>
              <div>{linkError.detail}</div>
            </div>
          )}

          {isAdmin ? (
            <div>
              <label className="block text-xs font-semibold text-[#172B4D]">
                Select Registered Client Account
              </label>
              <select
                value={selectedClientUserId}
                onChange={(e) => setSelectedClientUserId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
              >
                <option value="">Choose Client-role account...</option>
                {clientUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.fullName} ({u.email})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-[#172B4D]">
                Client User ID (UUID)
              </label>
              <input
                type="text"
                value={selectedClientUserId}
                onChange={(e) => setSelectedClientUserId(e.target.value)}
                placeholder="Paste registered Client user UUID..."
                className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
              />
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setLinkingClient(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={!selectedClientUserId || linkClientUserMutation.isPending}
              onClick={() => {
                if (!linkingClient) return;
                linkClientUserMutation.mutate({
                  clientId: linkingClient.id,
                  userId: selectedClientUserId,
                });
              }}
            >
              Link Account
            </Button>
          </div>
        </div>
      </DetailDrawer>
    </div>
  );
}

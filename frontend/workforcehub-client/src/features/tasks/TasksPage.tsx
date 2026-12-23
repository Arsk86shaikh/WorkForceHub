import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  FolderPlus,
  Layers,
  PauseCircle,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { Badge, type BadgeVariant } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { DetailDrawer } from '../../components/ui/DetailDrawer';
import { PageHeader } from '../../components/ui/PageHeader';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SuccessBanner,
} from '../../components/ui/StateViews';
import type { PriorityLevel } from '../../types/projects';
import type { WorkTask, WorkTaskStatus } from '../../types/tasks';
import { parseApiError } from '../../utils/errorParser';
import { useAuth } from '../auth/useAuth';
import { workforceApi } from '../employees/workforceApi';
import { projectsApi } from '../projects/projectsApi';
import { tasksApi } from './tasksApi';

const KANBAN_COLUMNS: { status: WorkTaskStatus; label: string; dotClass: string }[] = [
  { status: 'Pending', label: 'Pending', dotClass: 'bg-slate-400' },
  { status: 'InProgress', label: 'In Progress', dotClass: 'bg-sky-500' },
  { status: 'InReview', label: 'In Review', dotClass: 'bg-amber-500' },
  { status: 'Completed', label: 'Completed', dotClass: 'bg-emerald-500' },
];

const PRIORITY_BADGE: Record<PriorityLevel, BadgeVariant> = {
  Critical: 'danger',
  High: 'warning',
  Medium: 'info',
  Low: 'neutral',
};

const STATUS_LABELS: Record<WorkTaskStatus, string> = {
  Pending: 'Pending',
  InProgress: 'In Progress',
  OnHold: 'On Hold',
  InReview: 'In Review',
  Completed: 'Completed',
  Rejected: 'Rejected',
};

export function TasksPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const primaryRole = user?.roles[0] ?? 'Worker';
  const canManageTasks =
    primaryRole === 'CompanyAdmin' ||
    primaryRole === 'ProjectManager' ||
    primaryRole === 'Supervisor';
  const canDeleteTasks =
    primaryRole === 'CompanyAdmin' || primaryRole === 'ProjectManager';

  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState<string>('All');
  const [projectFilter, setProjectFilter] = useState<string>('All');
  const [workListFilter, setWorkListFilter] = useState<string>('All');
  const [priorityFilter, setPriorityFilter] = useState<'All' | PriorityLevel>('All');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [formProjectId, setFormProjectId] = useState('');
  const [formWorkListId, setFormWorkListId] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formPriority, setFormPriority] = useState<PriorityLevel>('Medium');
  const [formDueDate, setFormDueDate] = useState('');
  const [formAssigneeId, setFormAssigneeId] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [holdReason, setHoldReason] = useState('');
  const [verifyNote, setVerifyNote] = useState('');
  const [verifyFilter, setVerifyFilter] = useState<'All' | 'NeedsVerify' | 'Verified'>('All');

  const [wlFormOpen, setWlFormOpen] = useState(false);
  const [wlProjectId, setWlProjectId] = useState('');
  const [wlName, setWlName] = useState('');
  const [wlDescription, setWlDescription] = useState('');
  const [wlStarterTasks, setWlStarterTasks] = useState<string[]>(['']);

  const tasksQuery = useQuery({
    queryKey: ['tasks', 'list'],
    queryFn: () => tasksApi.listTasks({ page: 1, pageSize: 100 }),
  });

  const workListsQuery = useQuery({
    queryKey: ['tasks', 'worklists'],
    queryFn: () => tasksApi.listWorkLists(),
  });

  const projectsQuery = useQuery({
    queryKey: ['tasks', 'projects'],
    queryFn: () => projectsApi.listProjects({ page: 1, pageSize: 50 }),
  });

  const departmentsQuery = useQuery({
    queryKey: ['departments', 'active'],
    queryFn: () => workforceApi.listDepartments(false),
  });

  const selectedProjectDetailQuery = useQuery({
    queryKey: ['tasks', 'project-detail', formProjectId],
    queryFn: () => projectsApi.getProject(formProjectId),
    enabled: formOpen && Boolean(formProjectId),
    retry: false,
  });

  const tasks = useMemo(() => tasksQuery.data?.items ?? [], [tasksQuery.data]);
  const workLists = useMemo(() => workListsQuery.data ?? [], [workListsQuery.data]);
  const projects = useMemo(() => projectsQuery.data?.items ?? [], [projectsQuery.data]);
  const departments = useMemo(() => departmentsQuery.data ?? [], [departmentsQuery.data]);
  const visibleProjects = useMemo(
    () =>
      departmentFilter === 'All'
        ? projects
        : projects.filter((p) => p.departmentId === departmentFilter),
    [projects, departmentFilter],
  );
  const visibleWorkLists = useMemo(() => {
    const projectIds = new Set(visibleProjects.map((p) => p.id));
    return workLists.filter((wl) => {
      if (projectFilter !== 'All') return wl.projectId === projectFilter;
      return departmentFilter === 'All' || projectIds.has(wl.projectId);
    });
  }, [workLists, visibleProjects, projectFilter, departmentFilter]);
  const formProjectWorkLists = useMemo(
    () => workLists.filter((wl) => wl.projectId === formProjectId),
    [workLists, formProjectId],
  );

  const eligibleAssignees = useMemo(() => {
    const detail = selectedProjectDetailQuery.data;
    if (!detail) return [];
    const options: { id: string; label: string }[] = [];
    if (detail.summary.managerEmployeeId && detail.summary.managerName) {
      options.push({
        id: detail.summary.managerEmployeeId,
        label: `${detail.summary.managerName} (Project Manager)`,
      });
    }
    for (const member of detail.members.filter((m) => m.isActive)) {
      if (!options.some((o) => o.id === member.employeeId)) {
        options.push({
          id: member.employeeId,
          label: `${member.employeeName} (${member.projectRole})`,
        });
      }
    }
    return options;
  }, [selectedProjectDetailQuery.data]);

  const selectedTask = tasks.find((t) => t.id === selectedTaskId) ?? null;

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      const matchesSearch =
        !q ||
        t.title.toLowerCase().includes(q) ||
        (t.assignedToName ?? '').toLowerCase().includes(q) ||
        t.projectCode.toLowerCase().includes(q) ||
        t.projectName.toLowerCase().includes(q) ||
        (t.departmentName ?? '').toLowerCase().includes(q) ||
        (t.workListName ?? '').toLowerCase().includes(q);
      const matchesDept = departmentFilter === 'All' || t.departmentId === departmentFilter;
      const matchesProject = projectFilter === 'All' || t.projectId === projectFilter;
      const matchesWorkList =
        workListFilter === 'All' ||
        (workListFilter === '__none__' ? !t.workListId : t.workListId === workListFilter);
      const matchesPriority = priorityFilter === 'All' || t.priority === priorityFilter;
      const matchesVerify =
        verifyFilter === 'All' ||
        (verifyFilter === 'Verified'
          ? Boolean(t.isVerified)
          : (t.status === 'InReview' || t.status === 'Completed') && !t.isVerified);
      return (
        matchesSearch &&
        matchesDept &&
        matchesProject &&
        matchesWorkList &&
        matchesPriority &&
        matchesVerify
      );
    });
  }, [tasks, search, departmentFilter, projectFilter, workListFilter, priorityFilter, verifyFilter]);

  const onHoldTasks = useMemo(
    () => filteredTasks.filter((t) => t.status === 'OnHold'),
    [filteredTasks],
  );

  const rejectedTasks = useMemo(
    () => filteredTasks.filter((t) => t.status === 'Rejected'),
    [filteredTasks],
  );

  async function invalidateTasks() {
    await queryClient.invalidateQueries({ queryKey: ['tasks'] });
    await queryClient.invalidateQueries({ queryKey: ['projects'] });
    await queryClient.invalidateQueries({ queryKey: ['dashboard-tasks'] });
  }

  const createWorkListMutation = useMutation({
    mutationFn: tasksApi.createWorkList,
    onSuccess: async (created) => {
      setActionError(null);
      setBanner(
        `Work list "${created.name}" created on ${created.projectCode}${created.taskCount > 0 ? ` with ${created.taskCount} task(s)` : ''}.`,
      );
      setWlFormOpen(false);
      setWlName('');
      setWlDescription('');
      setWlStarterTasks(['']);
      await invalidateTasks();
    },
    onError: (err) => {
      setActionError(parseApiError(err, 'Could not create work list.').detail);
    },
  });

  const deleteWorkListMutation = useMutation({
    mutationFn: tasksApi.deleteWorkList,
    onSuccess: async () => {
      setActionError(null);
      setWorkListFilter('All');
      setBanner('Work list deleted (existing tasks were preserved).');
      await invalidateTasks();
    },
    onError: (err) => {
      setActionError(parseApiError(err, 'Could not delete work list.').detail);
    },
  });

  const createMutation = useMutation({
    mutationFn: tasksApi.createTask,
    onSuccess: async (created) => {
      setActionError(null);
      setBanner(`Task "${created.title}" created and saved.`);
      setFormOpen(false);
      await invalidateTasks();
    },
    onError: (err) => {
      setActionError(parseApiError(err, 'Could not create task.').detail);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Parameters<typeof tasksApi.updateTask>[1] }) =>
      tasksApi.updateTask(id, payload),
    onSuccess: async (updated) => {
      setActionError(null);
      setBanner(`Task "${updated.title}" updated.`);
      setFormOpen(false);
      setEditingTaskId(null);
      await invalidateTasks();
    },
    onError: (err) => {
      setActionError(parseApiError(err, 'Could not update task.').detail);
    },
  });

  const transitionMutation = useMutation({
    mutationFn: ({
      id,
      status,
      reason,
    }: {
      id: string;
      status: WorkTaskStatus;
      reason?: string | null;
    }) => tasksApi.transitionTaskStatus(id, status, reason),
    onSuccess: async (updated) => {
      setActionError(null);
      setRejectReason('');
      setHoldReason('');
      setBanner(`Task "${updated.title}" moved to ${STATUS_LABELS[updated.status]}.`);
      await invalidateTasks();
    },
    onError: (err) => {
      setActionError(parseApiError(err, 'Could not update task status.').detail);
    },
  });

  const verifyMutation = useMutation({
    mutationFn: ({
      id,
      approved,
      note,
    }: {
      id: string;
      approved: boolean;
      note?: string | null;
    }) => tasksApi.verifyTask(id, approved, note),
    onSuccess: async (updated, vars) => {
      setActionError(null);
      setVerifyNote('');
      setBanner(
        vars.approved
          ? `Task "${updated.title}" verified & approved!`
          : `Task "${updated.title}" sent back for rework.`,
      );
      await invalidateTasks();
    },
    onError: (err) => {
      setActionError(parseApiError(err, 'Could not submit task verification.').detail);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: tasksApi.deleteTask,
    onSuccess: async () => {
      setActionError(null);
      setSelectedTaskId(null);
      setBanner('Task deleted from database.');
      await invalidateTasks();
    },
    onError: (err) => {
      setActionError(parseApiError(err, 'Could not delete task.').detail);
    },
  });

  function openCreateWorkList() {
    setActionError(null);
    setFormOpen(false);
    setWlProjectId(projectFilter !== 'All' ? projectFilter : (projects[0]?.id ?? ''));
    setWlName('');
    setWlDescription('');
    setWlStarterTasks(['']);
    setWlFormOpen(true);
  }

  function openCreateForm(presetProjectId?: string, presetWorkListId?: string) {
    setActionError(null);
    setWlFormOpen(false);
    setEditingTaskId(null);
    setFormProjectId(
      presetProjectId ?? (projectFilter !== 'All' ? projectFilter : (projects[0]?.id ?? '')),
    );
    setFormWorkListId(
      presetWorkListId ??
        (workListFilter !== 'All' && workListFilter !== '__none__' ? workListFilter : ''),
    );
    setFormTitle('');
    setFormDescription('');
    setFormPriority('Medium');
    setFormDueDate('');
    setFormAssigneeId('');
    setFormOpen(true);
  }

  function openEditForm(task: WorkTask) {
    setActionError(null);
    setWlFormOpen(false);
    setEditingTaskId(task.id);
    setFormProjectId(task.projectId);
    setFormWorkListId(task.workListId ?? '');
    setFormTitle(task.title);
    setFormDescription(task.description ?? '');
    setFormPriority(task.priority);
    setFormDueDate(task.dueDate ?? '');
    setFormAssigneeId(task.assignedToEmployeeId ?? '');
    setSelectedTaskId(null);
    setFormOpen(true);
  }

  function handleWorkListSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!wlProjectId) {
      setActionError('Select a project for this work list.');
      return;
    }
    if (!wlName.trim()) {
      setActionError('Work list name is required.');
      return;
    }
    const starter = wlStarterTasks.map((t) => t.trim()).filter(Boolean);
    createWorkListMutation.mutate({
      projectId: wlProjectId,
      name: wlName.trim(),
      description: wlDescription.trim() || null,
      tasks: starter,
    });
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!formTitle.trim()) {
      setActionError('Task title is required.');
      return;
    }

    if (editingTaskId) {
      updateMutation.mutate({
        id: editingTaskId,
        payload: {
          workListId: formWorkListId || null,
          title: formTitle.trim(),
          description: formDescription.trim() || null,
          priority: formPriority,
          dueDate: formDueDate || null,
          assignedToEmployeeId: formAssigneeId || null,
        },
      });
    } else {
      if (!formProjectId) {
        setActionError('Select a project before creating a task.');
        return;
      }
      createMutation.mutate({
        projectId: formProjectId,
        workListId: formWorkListId || null,
        title: formTitle.trim(),
        description: formDescription.trim() || null,
        priority: formPriority,
        dueDate: formDueDate || null,
        assignedToEmployeeId: formAssigneeId || null,
      });
    }
  }

  if (tasksQuery.isLoading) {
    return <LoadingState message="Loading project tasks..." />;
  }

  if (tasksQuery.isError) {
    return (
      <ErrorState
        title="Could not load tasks"
        message={parseApiError(tasksQuery.error, 'Failed to fetch tasks.').detail}
        onRetry={() => void tasksQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tasks Kanban"
        description="Live database-backed field execution across Pending, In Progress, In Review, and Completed stages."
        actions={
          canManageTasks && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={projects.length === 0}
                onClick={openCreateWorkList}
              >
                <FolderPlus className="h-3.5 w-3.5" />
                New Work List
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={projects.length === 0}
                onClick={() => openCreateForm()}
              >
                <Plus className="h-3.5 w-3.5" />
                New Task
              </Button>
            </div>
          )
        }
      />

      {banner && <SuccessBanner message={banner} />}
      {actionError && <ErrorState title="Task action failed" message={actionError} />}

      {wlFormOpen && canManageTasks && (
        <Card className="border-[#0D9488]/40 p-5">
          <form onSubmit={handleWorkListSubmit} className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-[#0D9488]" />
                <h2 className="text-sm font-semibold text-[#172B4D]">
                  Create Project Work List (with N Tasks)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setWlFormOpen(false)}
                className="text-xs font-medium text-[#64748B] hover:text-[#172B4D]"
              >
                Close
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label htmlFor="wl-project" className="block text-xs font-semibold text-[#172B4D]">
                  Project
                </label>
                <select
                  id="wl-project"
                  value={wlProjectId}
                  onChange={(e) => setWlProjectId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
                >
                  <option value="">Select project...</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.projectCode} — {p.name}
                      {p.departmentName ? ` (${p.departmentName})` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="wl-name" className="block text-xs font-semibold text-[#172B4D]">
                  Work List Name
                </label>
                <input
                  id="wl-name"
                  type="text"
                  required
                  value={wlName}
                  onChange={(e) => setWlName(e.target.value)}
                  placeholder="e.g. Foundation Work, Electrical Phase 1"
                  className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
                />
              </div>
              <div>
                <label htmlFor="wl-desc" className="block text-xs font-semibold text-[#172B4D]">
                  Description (Optional)
                </label>
                <input
                  id="wl-desc"
                  type="text"
                  value={wlDescription}
                  onChange={(e) => setWlDescription(e.target.value)}
                  placeholder="Scope or stage notes..."
                  className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
                />
              </div>
            </div>

            <div className="space-y-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#172B4D]">
                  Tasks inside this Work List (add any number)
                </span>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setWlStarterTasks((prev) => [...prev, ''])}
                >
                  <Plus className="h-3 w-3" />
                  Add Task Row
                </Button>
              </div>
              <div className="space-y-2">
                {wlStarterTasks.map((title, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="w-6 text-right text-xs font-semibold text-[#64748B]">
                      {idx + 1}.
                    </span>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) =>
                        setWlStarterTasks((prev) =>
                          prev.map((item, i) => (i === idx ? e.target.value : item)),
                        )
                      }
                      placeholder={`Task ${idx + 1} title (e.g. Site excavation)`}
                      className="flex-1 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
                    />
                    {wlStarterTasks.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setWlStarterTasks((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="rounded-md p-1.5 text-[#64748B] hover:bg-rose-50 hover:text-rose-700"
                        aria-label="Remove task row"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={() => setWlFormOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" disabled={createWorkListMutation.isPending}>
                {createWorkListMutation.isPending ? 'Creating...' : 'Create Work List & Tasks'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {formOpen && canManageTasks && (
        <Card className="p-5">
          <form onSubmit={handleFormSubmit} className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#172B4D]">
                {editingTaskId ? 'Edit Task' : 'Create Project Task'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setFormOpen(false);
                  setEditingTaskId(null);
                }}
                className="text-xs font-medium text-[#64748B] hover:text-[#172B4D]"
              >
                Close
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label htmlFor="task-project" className="block text-xs font-semibold text-[#172B4D]">
                  Project
                </label>
                <select
                  id="task-project"
                  value={formProjectId}
                  disabled={Boolean(editingTaskId)}
                  onChange={(e) => {
                    setFormProjectId(e.target.value);
                    setFormWorkListId('');
                    setFormAssigneeId('');
                  }}
                  className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488] disabled:bg-[#F8FAFC]"
                >
                  <option value="">Select project...</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.projectCode} — {p.name}
                      {p.departmentName ? ` (${p.departmentName})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="task-worklist" className="block text-xs font-semibold text-[#172B4D]">
                  Work List (Optional)
                </label>
                <select
                  id="task-worklist"
                  value={formWorkListId}
                  onChange={(e) => setFormWorkListId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
                >
                  <option value="">No Work List</option>
                  {formProjectWorkLists.map((wl) => (
                    <option key={wl.id} value={wl.id}>
                      {wl.name} ({wl.completedTaskCount}/{wl.taskCount})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="task-title" className="block text-xs font-semibold text-[#172B4D]">
                  Task Title
                </label>
                <input
                  id="task-title"
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g. Inspect rebar cage Section B"
                  className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
                />
              </div>

              <div>
                <label htmlFor="task-priority" className="block text-xs font-semibold text-[#172B4D]">
                  Priority
                </label>
                <select
                  id="task-priority"
                  value={formPriority}
                  onChange={(e) => setFormPriority(e.target.value as PriorityLevel)}
                  className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Critical">Critical</option>
                </select>
              </div>

              <div>
                <label htmlFor="task-due" className="block text-xs font-semibold text-[#172B4D]">
                  Due Date
                </label>
                <input
                  id="task-due"
                  type="date"
                  value={formDueDate}
                  onChange={(e) => setFormDueDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="task-assignee" className="block text-xs font-semibold text-[#172B4D]">
                  Assign Project Member (Optional)
                </label>
                <select
                  id="task-assignee"
                  value={formAssigneeId}
                  onChange={(e) => setFormAssigneeId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
                >
                  <option value="">Unassigned</option>
                  {eligibleAssignees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.label}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-[#64748B]">
                  Only the project manager or active project members can be assigned.
                </p>
              </div>

              <div>
                <label htmlFor="task-desc" className="block text-xs font-semibold text-[#172B4D]">
                  Description / Field Instructions
                </label>
                <input
                  id="task-desc"
                  type="text"
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Optional scope notes or inspection checklist..."
                  className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setFormOpen(false);
                  setEditingTaskId(null);
                }}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={createMutation.isPending || updateMutation.isPending}
              >
                {editingTaskId ? 'Save Changes' : 'Create Task'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {visibleWorkLists.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#64748B]">
              <Layers className="h-3.5 w-3.5 text-[#0D9488]" />
              Project Work Lists ({visibleWorkLists.length})
            </div>
            {workListFilter !== 'All' && (
              <button
                type="button"
                onClick={() => setWorkListFilter('All')}
                className="text-xs font-medium text-[#0D9488] hover:underline"
              >
                Show all work lists
              </button>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visibleWorkLists.map((wl) => {
              const isSelected = workListFilter === wl.id;
              return (
                <div
                  key={wl.id}
                  onClick={() => setWorkListFilter(isSelected ? 'All' : wl.id)}
                  className={`cursor-pointer rounded-lg border bg-white p-3.5 transition-colors ${
                    isSelected
                      ? 'border-[#0D9488] ring-2 ring-[#0D9488]/20'
                      : 'border-[#E2E8F0] hover:border-[#0D9488]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-[#172B4D]">{wl.name}</div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px] text-[#64748B]">
                        <span className="font-semibold text-[#0D9488]">{wl.projectCode}</span>
                        {wl.departmentName && <span>· {wl.departmentName}</span>}
                      </div>
                    </div>
                    {canDeleteTasks && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteWorkListMutation.mutate(wl.id);
                        }}
                        className="rounded p-1 text-[#64748B] hover:bg-rose-50 hover:text-rose-700"
                        title="Delete work list"
                        aria-label={`Delete work list ${wl.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="mt-2.5 flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#F1F5F9]">
                      <div
                        className={`h-full rounded-full ${
                          wl.progressPercent >= 100 ? 'bg-emerald-500' : 'bg-[#0D9488]'
                        }`}
                        style={{ width: `${wl.progressPercent}%` }}
                      />
                    </div>
                    <span className="tabular-nums text-[10px] font-semibold text-[#172B4D]">
                      {wl.completedTaskCount}/{wl.taskCount}
                    </span>
                  </div>
                  {canManageTasks && (
                    <div className="mt-2.5 flex justify-end">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openCreateForm(wl.projectId, wl.id);
                        }}
                        className="inline-flex items-center gap-1 rounded border border-[#E2E8F0] px-2 py-0.5 text-[11px] font-medium text-[#0D9488] hover:border-[#0D9488] hover:bg-[#F0FDFA]"
                      >
                        <Plus className="h-3 w-3" />
                        Add Task
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {workListFilter !== 'All' && workListFilter !== '__none__' && (() => {
            const activeWl = visibleWorkLists.find((w) => w.id === workListFilter);
            if (!activeWl) return null;
            const wlTasks = tasks.filter((t) => t.workListId === activeWl.id);

            return (
              <Card className="overflow-hidden border-[#0D9488]/40">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#F0FDFA] px-4 py-3">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
                      <Layers className="h-4 w-4 text-[#0D9488]" />
                      {activeWl.name}
                      <span className="tabular-nums rounded bg-white px-2 py-0.5 text-xs font-semibold text-[#0F766E] ring-1 ring-[#0D9488]/25">
                        {wlTasks.length} {wlTasks.length === 1 ? 'task' : 'tasks'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#475569]">
                      {activeWl.projectCode} · {activeWl.projectName}
                      {activeWl.departmentName ? ` · ${activeWl.departmentName}` : ''} — All tasks under this work list ({activeWl.completedTaskCount}/{activeWl.taskCount} completed)
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {canManageTasks && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => openCreateForm(activeWl.projectId, activeWl.id)}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Task to {activeWl.name}
                      </Button>
                    )}
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setWorkListFilter('All')}
                    >
                      Close View
                    </Button>
                  </div>
                </div>

                {wlTasks.length === 0 ? (
                  <div className="px-4 py-5 text-center text-xs text-[#64748B]">
                    No tasks added to this work list yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] font-semibold text-[#64748B]">
                        <tr>
                          <th className="px-4 py-2.5">Task</th>
                          <th className="px-4 py-2.5">Assignee</th>
                          <th className="px-4 py-2.5">Due Date</th>
                          <th className="px-4 py-2.5">Priority</th>
                          <th className="px-4 py-2.5">Status</th>
                          <th className="px-4 py-2.5">Verification</th>
                          <th className="px-4 py-2.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0]">
                        {wlTasks.map((task) => (
                          <tr key={task.id} className="hover:bg-[#F8FAFC]">
                            <td className="px-4 py-2.5">
                              <button
                                type="button"
                                onClick={() => setSelectedTaskId(task.id)}
                                className="cursor-pointer text-left font-semibold text-[#172B4D] hover:text-[#0D9488]"
                              >
                                {task.title}
                              </button>
                            </td>
                            <td className="px-4 py-2.5 text-[#475569]">
                              {task.assignedToName ?? 'Unassigned'}
                            </td>
                            <td className="tabular-nums px-4 py-2.5 text-[#64748B]">
                              {task.dueDate ?? '—'}
                            </td>
                            <td className="px-4 py-2.5">
                              <Badge variant={PRIORITY_BADGE[task.priority]}>{task.priority}</Badge>
                            </td>
                            <td className="px-4 py-2.5">
                              <Badge
                                variant={
                                  task.status === 'Completed'
                                    ? 'success'
                                    : task.status === 'OnHold'
                                      ? 'warning'
                                      : task.status === 'Rejected'
                                        ? 'danger'
                                        : task.status === 'InReview'
                                          ? 'teal'
                                          : task.status === 'InProgress'
                                            ? 'info'
                                            : 'neutral'
                                }
                              >
                                {STATUS_LABELS[task.status]}
                              </Badge>
                            </td>
                            <td className="px-4 py-2.5">
                              {task.isVerified ? (
                                <Badge variant="success">
                                  <CheckCircle2 className="mr-0.5 h-3 w-3" />
                                  Verified
                                </Badge>
                              ) : task.status === 'Completed' || task.status === 'InReview' ? (
                                <Badge variant="warning">Needs Check</Badge>
                              ) : (
                                <span className="text-[#94A3B8]">—</span>
                              )}
                            </td>
                            <td className="px-4 py-2.5 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                {canManageTasks && (
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => openEditForm(task)}
                                  >
                                    <Pencil className="h-3 w-3" />
                                    Edit
                                  </Button>
                                )}
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => setSelectedTaskId(task.id)}
                                >
                                  Details
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            );
          })()}
        </div>
      )}

      <Card className="p-4">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-3">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#64748B]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search task, assignee, work list..."
              className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] py-2 pr-3 pl-9 text-sm text-[#172B4D] outline-none focus:border-[#0D9488] focus:bg-white"
            />
          </div>
          <div className="md:col-span-2">
            <select
              value={departmentFilter}
              onChange={(e) => {
                setDepartmentFilter(e.target.value);
                setProjectFilter('All');
                setWorkListFilter('All');
              }}
              aria-label="Filter by department"
              className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
            >
              <option value="All">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3">
            <select
              value={projectFilter}
              onChange={(e) => {
                setProjectFilter(e.target.value);
                setWorkListFilter('All');
              }}
              aria-label="Filter by project"
              className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
            >
              <option value="All">All Projects</option>
              {visibleProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.projectCode} · {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              value={workListFilter}
              onChange={(e) => setWorkListFilter(e.target.value)}
              aria-label="Filter by work list"
              className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
            >
              <option value="All">All Work Lists</option>
              {visibleWorkLists.map((wl) => (
                <option key={wl.id} value={wl.id}>
                  {wl.name}
                </option>
              ))}
              <option value="__none__">No Work List</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as 'All' | PriorityLevel)}
              aria-label="Filter by task priority"
              className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
            >
              <option value="All">All Priorities</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#E2E8F0] pt-3">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
            Verification:
          </span>
          {(
            [
              { key: 'All', label: 'All Tasks' },
              { key: 'NeedsVerify', label: 'Needs Verification' },
              { key: 'Verified', label: 'Verified & Approved' },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setVerifyFilter(item.key)}
              className={`cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                verifyFilter === item.key
                  ? 'border-[#0D9488] bg-[#0D9488] text-white'
                  : 'border-[#E2E8F0] bg-white text-[#64748B] hover:border-[#0D9488] hover:text-[#172B4D]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </Card>

      {onHoldTasks.length > 0 && (
        <Card className="border-amber-200 bg-amber-50/60 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-800">
            <PauseCircle className="h-4 w-4" />
            On Hold Tasks ({onHoldTasks.length})
          </div>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {onHoldTasks.map((task) => (
              <div
                key={task.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-white p-3 text-xs"
              >
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => setSelectedTaskId(task.id)}
                    className="truncate font-semibold text-[#172B4D] hover:text-[#0D9488]"
                  >
                    {task.projectCode} · {task.title}
                  </button>
                  {task.holdReason && (
                    <p className="mt-0.5 text-amber-800">Hold reason: {task.holdReason}</p>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  {canManageTasks && (
                    <Button variant="secondary" size="sm" onClick={() => openEditForm(task)}>
                      <Pencil className="h-3 w-3" />
                      Edit
                    </Button>
                  )}
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() =>
                      transitionMutation.mutate({ id: task.id, status: 'InProgress' })
                    }
                  >
                    Resume
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {rejectedTasks.length > 0 && (
        <Card className="border-rose-200 bg-rose-50/60 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-rose-800">
            <AlertTriangle className="h-4 w-4" />
            Rejected / Rework Requested ({rejectedTasks.length})
          </div>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {rejectedTasks.map((task) => (
              <div
                key={task.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-white p-3 text-xs"
              >
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => setSelectedTaskId(task.id)}
                    className="truncate font-semibold text-[#172B4D] hover:text-[#0D9488]"
                  >
                    {task.projectCode} · {task.title}
                  </button>
                  {task.rejectionReason && (
                    <p className="mt-0.5 text-rose-700">Reason: {task.rejectionReason}</p>
                  )}
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    transitionMutation.mutate({ id: task.id, status: 'InProgress' })
                  }
                >
                  Resume In Progress
                </Button>
              </div>
            ))}
          </div>
        </Card>
      )}

      {tasks.length === 0 ? (
        <EmptyState
          title="No project tasks created yet"
          description={
            projects.length === 0
              ? 'Create a project first, then add tasks to track deliverables and team assignments in the Kanban board.'
              : 'Click New Task above to create your first live project task in the database.'
          }
          action={
            canManageTasks && projects.length > 0 ? (
              <div className="flex flex-wrap justify-center gap-2">
                <Button variant="secondary" size="sm" onClick={openCreateWorkList}>
                  <FolderPlus className="h-3.5 w-3.5" />
                  New Work List
                </Button>
                <Button variant="primary" size="sm" onClick={() => openCreateForm()}>
                  <Plus className="h-3.5 w-3.5" />
                  New Task
                </Button>
              </div>
            ) : undefined
          }
        />
      ) : filteredTasks.length === 0 ? (
        <EmptyState
          title="No tasks match filters"
          description="Adjust your search query, department, project, work list, or priority filter to display tasks."
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setSearch('');
                setDepartmentFilter('All');
                setProjectFilter('All');
                setWorkListFilter('All');
                setPriorityFilter('All');
                setVerifyFilter('All');
              }}
            >
              Reset filters
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {KANBAN_COLUMNS.map((col, colIndex) => {
            const colTasks = filteredTasks.filter((t) => t.status === col.status);
            return (
              <div
                key={col.status}
                className="flex flex-col rounded-lg border border-[#E2E8F0] bg-white"
              >
                <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3">
                  <div className="flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full ${col.dotClass}`} />
                    <span className="text-xs font-semibold text-[#172B4D]">{col.label}</span>
                  </div>
                  <span className="tabular-nums rounded border border-[#E2E8F0] bg-white px-1.5 py-0.5 text-[11px] font-semibold text-[#64748B]">
                    {colTasks.length}
                  </span>
                </div>

                <div className="flex-1 space-y-3 p-3">
                  {colTasks.length === 0 ? (
                    <div className="rounded-md border border-dashed border-[#E2E8F0] p-4 text-center text-xs text-[#64748B]">
                      No tasks in {col.label}
                    </div>
                  ) : (
                    colTasks.map((task) => {
                      const prevCol = colIndex > 0 ? KANBAN_COLUMNS[colIndex - 1] : null;
                      const nextCol =
                        colIndex < KANBAN_COLUMNS.length - 1
                          ? KANBAN_COLUMNS[colIndex + 1]
                          : null;
                      const canAdvancePrev =
                        prevCol && task.allowedNextStatuses.includes(prevCol.status);
                      const canAdvanceNext =
                        nextCol &&
                        task.allowedNextStatuses.includes(nextCol.status) &&
                        (canManageTasks || nextCol.status !== 'Completed');

                      return (
                        <div
                          key={task.id}
                          className="rounded-lg border border-[#E2E8F0] bg-white p-3.5 shadow-[0_1px_2px_rgba(20,45,78,0.03)] transition-colors hover:border-[#0D9488]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="tabular-nums text-[11px] font-semibold text-[#0D9488]">
                              {task.projectCode}
                            </span>
                            <div className="flex items-center gap-1">
                              {task.isVerified ? (
                                <Badge variant="success">
                                  <CheckCircle2 className="mr-0.5 h-3 w-3" />
                                  Verified
                                </Badge>
                              ) : (task.status === 'InReview' || task.status === 'Completed') ? (
                                <Badge variant="warning">Needs Check</Badge>
                              ) : null}
                              {task.isOverdue && <Badge variant="danger">Overdue</Badge>}
                              <Badge variant={PRIORITY_BADGE[task.priority]}>{task.priority}</Badge>
                            </div>
                          </div>
                          {(task.departmentName || task.workListName) && (
                            <div className="mt-1 flex flex-wrap gap-1">
                              {task.departmentName && (
                                <span className="inline-flex rounded bg-[#F0FDFA] px-1.5 py-0.5 text-[10px] font-medium text-[#0F766E] dark:bg-teal-950/50 dark:text-teal-300">
                                  {task.departmentName}
                                </span>
                              )}
                              {task.workListName && (
                                <span className="inline-flex items-center gap-0.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                  <Layers className="h-2.5 w-2.5" />
                                  {task.workListName}
                                </span>
                              )}
                            </div>
                          )}

                          <button
                            type="button"
                            onClick={() => setSelectedTaskId(task.id)}
                            className="mt-2 block text-left text-xs font-semibold leading-snug text-[#172B4D] hover:text-[#0D9488]"
                          >
                            {task.title}
                          </button>

                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
                            <span>{task.assignedToName ?? 'Unassigned'}</span>
                            {task.dueDate && (
                              <span
                                className={`tabular-nums inline-flex items-center gap-1 ${
                                  task.isOverdue ? 'font-semibold text-rose-700' : ''
                                }`}
                              >
                                <CalendarClock className="h-3 w-3" />
                                {task.dueDate}
                              </span>
                            )}
                          </div>

                          <div className="mt-3 flex items-center justify-between border-t border-[#E2E8F0] pt-2.5 text-[11px] text-[#64748B]">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedTaskId(task.id)}
                                className="font-medium text-[#64748B] hover:text-[#0D9488]"
                              >
                                Details →
                              </button>
                              {canManageTasks && (
                                <button
                                  type="button"
                                  onClick={() => openEditForm(task)}
                                  title="Edit task"
                                  aria-label={`Edit ${task.title}`}
                                  className="inline-flex items-center gap-0.5 font-medium text-[#64748B] hover:text-[#0D9488]"
                                >
                                  <Pencil className="h-3 w-3" />
                                  Edit
                                </button>
                              )}
                            </div>

                            <div className="flex items-center gap-1">
                              {prevCol && canAdvancePrev && (
                                <button
                                  type="button"
                                  disabled={transitionMutation.isPending}
                                  onClick={() =>
                                    transitionMutation.mutate({
                                      id: task.id,
                                      status: prevCol.status,
                                    })
                                  }
                                  title={`Move to ${prevCol.label}`}
                                  className="rounded border border-[#E2E8F0] p-1 text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#172B4D]"
                                  aria-label={`Move ${task.title} back to ${prevCol.label}`}
                                >
                                  <ArrowLeft className="h-3 w-3" />
                                </button>
                              )}
                              {nextCol && canAdvanceNext && (
                                <button
                                  type="button"
                                  disabled={transitionMutation.isPending}
                                  onClick={() =>
                                    transitionMutation.mutate({
                                      id: task.id,
                                      status: nextCol.status,
                                    })
                                  }
                                  title={`Move to ${nextCol.label}`}
                                  className="rounded border border-[#E2E8F0] p-1 text-[#0D9488] hover:bg-[#0D9488]/10"
                                  aria-label={`Advance ${task.title} to ${nextCol.label}`}
                                >
                                  <ArrowRight className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <DetailDrawer
        open={Boolean(selectedTask)}
        title={selectedTask?.title ?? ''}
        subtitle={
          selectedTask ? `${selectedTask.projectCode} · ${selectedTask.projectName}` : undefined
        }
        onClose={() => {
          setSelectedTaskId(null);
          setRejectReason('');
          setHoldReason('');
          setVerifyNote('');
        }}
      >
        {selectedTask && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={PRIORITY_BADGE[selectedTask.priority]}>
                {selectedTask.priority} Priority
              </Badge>
              <Badge variant={selectedTask.status === 'OnHold' ? 'warning' : 'navy'}>
                {STATUS_LABELS[selectedTask.status]}
              </Badge>
              {selectedTask.isVerified ? (
                <Badge variant="success">
                  <ShieldCheck className="mr-1 h-3 w-3" />
                  Verified &amp; Approved
                </Badge>
              ) : (selectedTask.status === 'InReview' || selectedTask.status === 'Completed') ? (
                <Badge variant="warning">Awaiting Verification</Badge>
              ) : null}
              {selectedTask.isOverdue && <Badge variant="danger">Overdue</Badge>}
            </div>

            {selectedTask.description && (
              <p className="text-sm leading-relaxed text-[#64748B]">{selectedTask.description}</p>
            )}

            {selectedTask.holdReason && selectedTask.status === 'OnHold' && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
                <span className="font-semibold">Hold reason: </span>
                {selectedTask.holdReason}
              </div>
            )}

            {selectedTask.isVerified && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
                <div className="flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  Verified by {selectedTask.verifiedByName ?? 'Reviewer'}
                  {selectedTask.verifiedAtUtc && (
                    <span className="font-normal text-emerald-700">
                      · {new Date(selectedTask.verifiedAtUtc).toLocaleString()}
                    </span>
                  )}
                </div>
                {selectedTask.verificationNote && (
                  <p className="mt-1 text-emerald-800">Note: {selectedTask.verificationNote}</p>
                )}
              </div>
            )}

            {selectedTask.rejectionReason && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
                <span className="font-semibold">Rejection reason: </span>
                {selectedTask.rejectionReason}
              </div>
            )}

            <dl className="grid grid-cols-2 gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs">
              <div>
                <dt className="text-[#64748B]">Department</dt>
                <dd className="mt-0.5 font-semibold text-[#172B4D]">
                  {selectedTask.departmentName ?? 'Unassigned'}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Project</dt>
                <dd className="mt-0.5 font-semibold text-[#172B4D]">{selectedTask.projectName}</dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Work List</dt>
                <dd className="mt-0.5 font-semibold text-[#172B4D]">
                  {selectedTask.workListName ?? 'None'}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Assignee</dt>
                <dd className="mt-0.5 font-semibold text-[#172B4D]">
                  {selectedTask.assignedToName ?? 'Unassigned'}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Deadline</dt>
                <dd className="tabular-nums mt-0.5 font-semibold text-[#172B4D]">
                  {selectedTask.dueDate ?? 'Not set'}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Created By</dt>
                <dd className="mt-0.5 font-semibold text-[#172B4D]">
                  {selectedTask.createdByName ?? 'System'}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Last Updated</dt>
                <dd className="tabular-nums mt-0.5 font-semibold text-[#172B4D]">
                  {new Date(selectedTask.updatedAtUtc).toLocaleDateString()}
                </dd>
              </div>
            </dl>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#172B4D]">Transition Status</div>
              <div className="flex flex-wrap gap-2">
                {selectedTask.allowedNextStatuses
                  .filter(
                    (s) =>
                      s !== 'Rejected' &&
                      s !== 'OnHold' &&
                      (canManageTasks || s !== 'Completed'),
                  )
                  .map((nextStatus) => (
                    <Button
                      key={nextStatus}
                      variant="secondary"
                      size="sm"
                      disabled={transitionMutation.isPending}
                      onClick={() =>
                        transitionMutation.mutate({ id: selectedTask.id, status: nextStatus })
                      }
                    >
                      Move to {STATUS_LABELS[nextStatus]}
                    </Button>
                  ))}
              </div>
            </div>

            {(selectedTask.status === 'InReview' || selectedTask.status === 'Completed') &&
              (canManageTasks || selectedTask.createdByUserId === user?.id) && (
                <div className="space-y-2.5 rounded-lg border border-emerald-200 bg-emerald-50/50 p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-900">
                    <ShieldCheck className="h-4 w-4 text-emerald-600" />
                    Creator Verification &amp; Approval
                  </div>
                  <p className="text-[11px] text-emerald-800">
                    Confirm the completed work meets quality checks, or send it back for rework.
                  </p>
                  <input
                    type="text"
                    value={verifyNote}
                    onChange={(e) => setVerifyNote(e.target.value)}
                    placeholder="Verification note (required if rejecting)..."
                    className="w-full rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs text-[#172B4D] outline-none focus:border-emerald-500"
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={verifyMutation.isPending}
                      onClick={() =>
                        verifyMutation.mutate({
                          id: selectedTask.id,
                          approved: true,
                          note: verifyNote.trim() || null,
                        })
                      }
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {selectedTask.isVerified ? 'Re-Verify & Approve' : 'Approve & Verify Task'}
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={!verifyNote.trim() || verifyMutation.isPending}
                      onClick={() =>
                        verifyMutation.mutate({
                          id: selectedTask.id,
                          approved: false,
                          note: verifyNote.trim(),
                        })
                      }
                    >
                      Reject / Request Rework
                    </Button>
                  </div>
                </div>
              )}

            {selectedTask.allowedNextStatuses.includes('OnHold') && (
              <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50/50 p-3.5">
                <label
                  htmlFor="hold-reason"
                  className="flex items-center gap-1.5 text-xs font-semibold text-amber-900"
                >
                  <PauseCircle className="h-3.5 w-3.5 text-amber-600" />
                  Put Task On Hold
                </label>
                <input
                  id="hold-reason"
                  type="text"
                  value={holdReason}
                  onChange={(e) => setHoldReason(e.target.value)}
                  placeholder="Optional hold reason (e.g. awaiting materials, approval)..."
                  className="w-full rounded-lg border border-amber-200 bg-white px-3 py-1.5 text-xs text-[#172B4D] outline-none focus:border-amber-400"
                />
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={transitionMutation.isPending}
                  onClick={() =>
                    transitionMutation.mutate({
                      id: selectedTask.id,
                      status: 'OnHold',
                      reason: holdReason.trim() || null,
                    })
                  }
                >
                  <PauseCircle className="h-3.5 w-3.5 text-amber-600" />
                  Hold Task
                </Button>
              </div>
            )}

            {canManageTasks && selectedTask.allowedNextStatuses.includes('Rejected') && (
              <div className="space-y-2 rounded-lg border border-rose-200 bg-rose-50/40 p-3.5">
                <label
                  htmlFor="reject-reason"
                  className="block text-xs font-semibold text-rose-800"
                >
                  Reject &amp; Request Rework
                </label>
                <input
                  id="reject-reason"
                  type="text"
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Enter rejection reason..."
                  className="w-full rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs text-[#172B4D] outline-none focus:border-rose-400"
                />
                <Button
                  variant="danger"
                  size="sm"
                  disabled={!rejectReason.trim() || transitionMutation.isPending}
                  onClick={() =>
                    transitionMutation.mutate({
                      id: selectedTask.id,
                      status: 'Rejected',
                      reason: rejectReason.trim(),
                    })
                  }
                >
                  Reject Task
                </Button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-4">
              {canManageTasks && (
                <Button variant="secondary" size="sm" onClick={() => openEditForm(selectedTask)}>
                  <Pencil className="h-3.5 w-3.5" />
                  Edit Task
                </Button>
              )}
              {canDeleteTasks && (
                <Button
                  variant="danger"
                  size="sm"
                  disabled={deleteMutation.isPending}
                  onClick={() => deleteMutation.mutate(selectedTask.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete Task
                </Button>
              )}
            </div>
          </div>
        )}
      </DetailDrawer>
    </div>
  );
}

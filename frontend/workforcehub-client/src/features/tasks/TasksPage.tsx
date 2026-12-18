import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Pencil,
  Plus,
  Search,
  Trash2,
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
  const [projectFilter, setProjectFilter] = useState<string>('All');
  const [priorityFilter, setPriorityFilter] = useState<'All' | PriorityLevel>('All');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [formProjectId, setFormProjectId] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formPriority, setFormPriority] = useState<PriorityLevel>('Medium');
  const [formDueDate, setFormDueDate] = useState('');
  const [formAssigneeId, setFormAssigneeId] = useState('');
  const [rejectReason, setRejectReason] = useState('');

  const tasksQuery = useQuery({
    queryKey: ['tasks', 'list'],
    queryFn: () => tasksApi.listTasks({ page: 1, pageSize: 100 }),
  });

  const projectsQuery = useQuery({
    queryKey: ['tasks', 'projects'],
    queryFn: () => projectsApi.listProjects({ page: 1, pageSize: 50 }),
  });

  const selectedProjectDetailQuery = useQuery({
    queryKey: ['tasks', 'project-detail', formProjectId],
    queryFn: () => projectsApi.getProject(formProjectId),
    enabled: formOpen && Boolean(formProjectId),
    retry: false,
  });

  const tasks = useMemo(() => tasksQuery.data?.items ?? [], [tasksQuery.data]);
  const projects = useMemo(() => projectsQuery.data?.items ?? [], [projectsQuery.data]);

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
        t.projectName.toLowerCase().includes(q);
      const matchesProject = projectFilter === 'All' || t.projectId === projectFilter;
      const matchesPriority = priorityFilter === 'All' || t.priority === priorityFilter;
      return matchesSearch && matchesProject && matchesPriority;
    });
  }, [tasks, search, projectFilter, priorityFilter]);

  const rejectedTasks = useMemo(
    () => filteredTasks.filter((t) => t.status === 'Rejected'),
    [filteredTasks],
  );

  async function invalidateTasks() {
    await queryClient.invalidateQueries({ queryKey: ['tasks'] });
    await queryClient.invalidateQueries({ queryKey: ['dashboard-tasks'] });
  }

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
      setBanner(`Task "${updated.title}" moved to ${STATUS_LABELS[updated.status]}.`);
      await invalidateTasks();
    },
    onError: (err) => {
      setActionError(parseApiError(err, 'Could not update task status.').detail);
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

  function openCreateForm() {
    setActionError(null);
    setEditingTaskId(null);
    setFormProjectId(projects[0]?.id ?? '');
    setFormTitle('');
    setFormDescription('');
    setFormPriority('Medium');
    setFormDueDate('');
    setFormAssigneeId('');
    setFormOpen(true);
  }

  function openEditForm(task: WorkTask) {
    setActionError(null);
    setEditingTaskId(task.id);
    setFormProjectId(task.projectId);
    setFormTitle(task.title);
    setFormDescription(task.description ?? '');
    setFormPriority(task.priority);
    setFormDueDate(task.dueDate ?? '');
    setFormAssigneeId(task.assignedToEmployeeId ?? '');
    setSelectedTaskId(null);
    setFormOpen(true);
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
            <Button
              variant="primary"
              size="sm"
              disabled={projects.length === 0}
              onClick={openCreateForm}
            >
              <Plus className="h-3.5 w-3.5" />
              New Task
            </Button>
          )
        }
      />

      {banner && <SuccessBanner message={banner} />}
      {actionError && <ErrorState title="Task action failed" message={actionError} />}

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
                    setFormAssigneeId('');
                  }}
                  className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488] disabled:bg-[#F8FAFC]"
                >
                  <option value="">Select project...</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.projectCode} — {p.name}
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

      <Card className="p-4">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-6">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#64748B]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter tasks by title, assignee, or project..."
              className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] py-2 pr-3 pl-9 text-sm text-[#172B4D] outline-none focus:border-[#0D9488] focus:bg-white"
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              aria-label="Filter by project"
              className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
            >
              <option value="All">All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.projectCode} · {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3">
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
      </Card>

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
              <Button variant="primary" size="sm" onClick={openCreateForm}>
                <Plus className="h-3.5 w-3.5" />
                New Task
              </Button>
            ) : undefined
          }
        />
      ) : filteredTasks.length === 0 ? (
        <EmptyState
          title="No tasks match filters"
          description="Adjust your search query, project, or priority filter to display tasks."
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setSearch('');
                setProjectFilter('All');
                setPriorityFilter('All');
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
                              {task.isOverdue && <Badge variant="danger">Overdue</Badge>}
                              <Badge variant={PRIORITY_BADGE[task.priority]}>{task.priority}</Badge>
                            </div>
                          </div>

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
                            <button
                              type="button"
                              onClick={() => setSelectedTaskId(task.id)}
                              className="font-medium text-[#64748B] hover:text-[#0D9488]"
                            >
                              Details →
                            </button>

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
        }}
      >
        {selectedTask && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={PRIORITY_BADGE[selectedTask.priority]}>
                {selectedTask.priority} Priority
              </Badge>
              <Badge variant="navy">{STATUS_LABELS[selectedTask.status]}</Badge>
              {selectedTask.isOverdue && <Badge variant="danger">Overdue</Badge>}
            </div>

            {selectedTask.description && (
              <p className="text-sm leading-relaxed text-[#64748B]">{selectedTask.description}</p>
            )}

            {selectedTask.rejectionReason && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
                <span className="font-semibold">Rejection reason: </span>
                {selectedTask.rejectionReason}
              </div>
            )}

            <dl className="grid grid-cols-2 gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs">
              <div>
                <dt className="text-[#64748B]">Project</dt>
                <dd className="mt-0.5 font-semibold text-[#172B4D]">{selectedTask.projectName}</dd>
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
                  .filter((s) => s !== 'Rejected' && (canManageTasks || s !== 'Completed'))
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

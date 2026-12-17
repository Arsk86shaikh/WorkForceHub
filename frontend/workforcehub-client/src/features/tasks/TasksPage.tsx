import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  CheckSquare,
  MessageSquare,
  Search,
} from 'lucide-react';
import { Badge, type BadgeVariant } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { DetailDrawer } from '../../components/ui/DetailDrawer';
import { PageHeader } from '../../components/ui/PageHeader';
import { EmptyState } from '../../components/ui/StateViews';

type KanbanStatus = 'Pending' | 'In Progress' | 'Review' | 'Completed';
type PriorityLevel = 'Critical' | 'High' | 'Medium' | 'Low';

interface TaskItem {
  id: string;
  code: string;
  projectCode: string;
  projectName: string;
  title: string;
  description: string;
  status: KanbanStatus;
  priority: PriorityLevel;
  assignee: string;
  assigneeRole: string;
  dueDate: string;
  isOverdue: boolean;
  subtasksDone: number;
  subtasksTotal: number;
  comments: { author: string; timestamp: string; text: string }[];
}

const KANBAN_COLUMNS: { status: KanbanStatus; label: string; dotClass: string }[] = [
  { status: 'Pending', label: 'Pending', dotClass: 'bg-slate-400' },
  { status: 'In Progress', label: 'In Progress', dotClass: 'bg-sky-500' },
  { status: 'Review', label: 'Review', dotClass: 'bg-amber-500' },
  { status: 'Completed', label: 'Completed', dotClass: 'bg-emerald-500' },
];

const PRIORITY_BADGE: Record<PriorityLevel, BadgeVariant> = {
  Critical: 'danger',
  High: 'warning',
  Medium: 'info',
  Low: 'neutral',
};

export function TasksPage() {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'All' | PriorityLevel>('All');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  const selectedTask = tasks.find((t) => t.id === selectedTaskId) ?? null;

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      const matchesSearch =
        !q ||
        t.code.toLowerCase().includes(q) ||
        t.title.toLowerCase().includes(q) ||
        t.assignee.toLowerCase().includes(q) ||
        t.projectCode.toLowerCase().includes(q);
      const matchesPriority = priorityFilter === 'All' || t.priority === priorityFilter;
      return matchesSearch && matchesPriority;
    });
  }, [tasks, search, priorityFilter]);

  function moveTask(taskId: string, nextStatus: KanbanStatus) {
    setTasks((prev) =>
      prev.map((task) =>
        task.id === taskId
          ? {
              ...task,
              status: nextStatus,
              isOverdue: nextStatus === 'Completed' ? false : task.isOverdue,
            }
          : task,
      ),
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tasks Kanban"
        description="Coordinate field execution across Pending, In Progress, Review, and Completed stages."
      />

      <Card className="p-4">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-8">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#64748B]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter tasks by code, title, assignee, or project..."
              className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] py-2 pr-3 pl-9 text-sm text-[#172B4D] outline-none focus:border-[#0D9488] focus:bg-white"
            />
          </div>
          <div className="md:col-span-4">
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

      {tasks.length === 0 ? (
        <EmptyState
          title="No project tasks created yet"
          description="Task assignments, Kanban workflows, and manager approvals activate in Phase 4 once tasks are created for your company projects."
        />
      ) : filteredTasks.length === 0 ? (
        <EmptyState
          title="No tasks match filters"
          description="Adjust your search query or priority filter to display tasks."
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setSearch('');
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

                      return (
                        <div
                          key={task.id}
                          className="rounded-lg border border-[#E2E8F0] bg-white p-3.5 shadow-[0_1px_2px_rgba(20,45,78,0.03)] transition-colors hover:border-[#0D9488]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="tabular-nums text-[11px] font-semibold text-[#0D9488]">
                              {task.code} · {task.projectCode}
                            </span>
                            <Badge variant={PRIORITY_BADGE[task.priority]}>{task.priority}</Badge>
                          </div>

                          <button
                            type="button"
                            onClick={() => setSelectedTaskId(task.id)}
                            className="mt-2 block text-left text-xs font-semibold leading-snug text-[#172B4D] hover:text-[#0D9488]"
                          >
                            {task.title}
                          </button>

                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
                            <span>{task.assignee}</span>
                            <span
                              className={`tabular-nums inline-flex items-center gap-1 ${
                                task.isOverdue ? 'font-semibold text-rose-700' : ''
                              }`}
                            >
                              <CalendarClock className="h-3 w-3" />
                              {task.dueDate}
                            </span>
                          </div>

                          <div className="mt-3 flex items-center justify-between border-t border-[#E2E8F0] pt-2.5 text-[11px] text-[#64748B]">
                            <span className="tabular-nums inline-flex items-center gap-1">
                              <CheckSquare className="h-3 w-3" />
                              {task.subtasksDone}/{task.subtasksTotal}
                            </span>

                            <div className="flex items-center gap-1">
                              {prevCol && (
                                <button
                                  type="button"
                                  onClick={() => moveTask(task.id, prevCol.status)}
                                  title={`Move to ${prevCol.label}`}
                                  className="rounded border border-[#E2E8F0] p-1 text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#172B4D]"
                                  aria-label={`Move ${task.code} back to ${prevCol.label}`}
                                >
                                  <ArrowLeft className="h-3 w-3" />
                                </button>
                              )}
                              {nextCol && (
                                <button
                                  type="button"
                                  onClick={() => moveTask(task.id, nextCol.status)}
                                  title={`Move to ${nextCol.label}`}
                                  className="rounded border border-[#E2E8F0] p-1 text-[#0D9488] hover:bg-[#0D9488]/10"
                                  aria-label={`Advance ${task.code} to ${nextCol.label}`}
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
        subtitle={selectedTask ? `${selectedTask.code} · ${selectedTask.projectCode}` : undefined}
        onClose={() => setSelectedTaskId(null)}
      >
        {selectedTask && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={PRIORITY_BADGE[selectedTask.priority]}>
                {selectedTask.priority} Priority
              </Badge>
              <Badge variant="navy">{selectedTask.status}</Badge>
              {selectedTask.isOverdue && <Badge variant="danger">Overdue</Badge>}
            </div>

            <p className="text-sm leading-relaxed text-[#64748B]">{selectedTask.description}</p>

            <dl className="grid grid-cols-2 gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs">
              <div>
                <dt className="text-[#64748B]">Project</dt>
                <dd className="mt-0.5 font-semibold text-[#172B4D]">{selectedTask.projectName}</dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Assignee</dt>
                <dd className="mt-0.5 font-semibold text-[#172B4D]">
                  {selectedTask.assignee} ({selectedTask.assigneeRole})
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Deadline</dt>
                <dd className="tabular-nums mt-0.5 font-semibold text-[#172B4D]">
                  {selectedTask.dueDate}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Subtasks</dt>
                <dd className="tabular-nums mt-0.5 font-semibold text-[#172B4D]">
                  {selectedTask.subtasksDone} of {selectedTask.subtasksTotal} completed
                </dd>
              </div>
            </dl>

            <div>
              <label
                htmlFor="task-status-select"
                className="block text-xs font-semibold text-[#172B4D]"
              >
                Update Kanban Stage
              </label>
              <select
                id="task-status-select"
                value={selectedTask.status}
                onChange={(e) => moveTask(selectedTask.id, e.target.value as KanbanStatus)}
                className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
              >
                {KANBAN_COLUMNS.map((c) => (
                  <option key={c.status} value={c.status}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-[#172B4D]">
                <MessageSquare className="h-4 w-4 text-[#64748B]" />
                Field Comments ({selectedTask.comments.length})
              </h3>
              {selectedTask.comments.length === 0 ? (
                <p className="mt-2 text-xs text-[#64748B]">No comments recorded yet.</p>
              ) : (
                <div className="mt-2.5 space-y-2">
                  {selectedTask.comments.map((c) => (
                    <div
                      key={`${c.author}-${c.timestamp}`}
                      className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs"
                    >
                      <div className="flex justify-between">
                        <span className="font-semibold text-[#172B4D]">{c.author}</span>
                        <span className="text-[#64748B]">{c.timestamp}</span>
                      </div>
                      <p className="mt-1 text-[#172B4D]">{c.text}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </DetailDrawer>
    </div>
  );
}

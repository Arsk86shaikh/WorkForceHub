import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  LayoutGrid,
  List,
  MapPin,
  Search,
  UserCheck,
} from 'lucide-react';
import { Badge, type BadgeVariant } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { DetailDrawer } from '../../components/ui/DetailDrawer';
import { PageHeader } from '../../components/ui/PageHeader';
import { EmptyState } from '../../components/ui/StateViews';
import {
  SAMPLE_PROJECTS,
  type PriorityLevel,
  type ProjectStatus,
  type SampleProject,
} from '../../data/workforceSampleData';

const STATUS_BADGE: Record<ProjectStatus, BadgeVariant> = {
  Active: 'teal',
  Planning: 'info',
  'On Hold': 'warning',
  Completed: 'success',
};

const PRIORITY_BADGE: Record<PriorityLevel, BadgeVariant> = {
  Critical: 'danger',
  High: 'warning',
  Medium: 'info',
  Low: 'neutral',
};

export function ProjectsPage() {
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | ProjectStatus>('All');
  const [priorityFilter, setPriorityFilter] = useState<'All' | PriorityLevel>('All');
  const [selectedProject, setSelectedProject] = useState<SampleProject | null>(null);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return SAMPLE_PROJECTS.filter((p) => {
      const matchesQuery =
        !query ||
        p.code.toLowerCase().includes(query) ||
        p.name.toLowerCase().includes(query) ||
        p.client.toLowerCase().includes(query) ||
        p.location.toLowerCase().includes(query);
      const matchesStatus = statusFilter === 'All' || p.status === statusFilter;
      const matchesPriority = priorityFilter === 'All' || p.priority === priorityFilter;
      return matchesQuery && matchesStatus && matchesPriority;
    });
  }, [search, statusFilter, priorityFilter]);

  function clearFilters() {
    setSearch('');
    setStatusFilter('All');
    setPriorityFilter('All');
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Projects"
        description="Monitor active construction packages, budgets, milestones, and site allocation."
        actions={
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
        }
      />

      <Card className="p-4">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-6">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#64748B]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by project code, name, client, or location..."
              className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] py-2 pr-3 pl-9 text-sm text-[#172B4D] outline-none transition focus:border-[#0D9488] focus:bg-white"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'All' | ProjectStatus)}
              aria-label="Filter by project status"
              className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
            >
              <option value="All">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Planning">Planning</option>
              <option value="On Hold">On Hold</option>
              <option value="Completed">Completed</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as 'All' | PriorityLevel)}
              aria-label="Filter by project priority"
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

      {filtered.length === 0 ? (
        <EmptyState
          title="No matching projects"
          description="No construction projects matched your current search or filter criteria."
          action={
            <Button variant="secondary" size="sm" onClick={clearFilters}>
              Clear filters
            </Button>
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
                  <th className="px-4 py-3 text-right">Budget</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filtered.map((project) => (
                  <tr
                    key={project.id}
                    onClick={() => setSelectedProject(project)}
                    className="cursor-pointer transition-colors hover:bg-[#F8FAFC]"
                  >
                    <td className="px-5 py-3.5">
                      <div className="tabular-nums text-xs font-semibold text-[#0D9488]">
                        {project.code}
                      </div>
                      <div className="font-semibold text-[#172B4D]">{project.name}</div>
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <div className="font-medium text-[#172B4D]">{project.client}</div>
                      <div className="text-[#64748B]">{project.location}</div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#172B4D]">{project.manager}</td>
                    <td className="px-4 py-3.5">
                      <Badge variant={STATUS_BADGE[project.status]} dot>
                        {project.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant={PRIORITY_BADGE[project.priority]}>{project.priority}</Badge>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex w-32 items-center gap-2">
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
                    </td>
                    <td className="tabular-nums px-4 py-3.5 text-right text-xs font-semibold text-[#172B4D]">
                      {project.budget}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((project) => (
            <Card
              key={project.id}
              className="flex flex-col justify-between p-5 transition-colors hover:border-[#0D9488]"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="tabular-nums text-xs font-semibold text-[#0D9488]">
                    {project.code}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Badge variant={PRIORITY_BADGE[project.priority]}>{project.priority}</Badge>
                    <Badge variant={STATUS_BADGE[project.status]} dot>
                      {project.status}
                    </Badge>
                  </div>
                </div>
                <h3 className="mt-2 text-base font-semibold text-[#172B4D]">{project.name}</h3>
                <p className="mt-1 line-clamp-2 text-xs text-[#64748B]">{project.description}</p>

                <div className="mt-4 space-y-1.5 text-xs text-[#64748B]">
                  <div className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5" />
                    <span>{project.location}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <UserCheck className="h-3.5 w-3.5" />
                    <span>PM: {project.manager} · {project.teamCount} assigned</span>
                  </div>
                </div>
              </div>

              <div className="mt-5 border-t border-[#E2E8F0] pt-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#64748B]">Overall Progress</span>
                  <span className="tabular-nums font-semibold text-[#172B4D]">
                    {project.progress}%
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#F8FAFC] ring-1 ring-[#E2E8F0]">
                  <div
                    className="h-full rounded-full bg-[#0D9488]"
                    style={{ width: `${project.progress}%` }}
                  />
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <span className="tabular-nums text-xs font-semibold text-[#172B4D]">
                    Budget: {project.budget}
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setSelectedProject(project)}
                  >
                    Milestones ({project.milestones.length})
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <DetailDrawer
        open={Boolean(selectedProject)}
        title={selectedProject?.name ?? ''}
        subtitle={selectedProject?.code}
        onClose={() => setSelectedProject(null)}
      >
        {selectedProject && (
          <div className="space-y-6">
            <div className="flex flex-wrap gap-2">
              <Badge variant={STATUS_BADGE[selectedProject.status]} dot>
                {selectedProject.status}
              </Badge>
              <Badge variant={PRIORITY_BADGE[selectedProject.priority]}>
                {selectedProject.priority} Priority
              </Badge>
              <Badge variant="navy">{selectedProject.budget}</Badge>
            </div>

            <p className="text-sm leading-relaxed text-[#64748B]">
              {selectedProject.description}
            </p>

            <dl className="grid grid-cols-2 gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs">
              <div>
                <dt className="text-[#64748B]">Client</dt>
                <dd className="mt-0.5 font-semibold text-[#172B4D]">{selectedProject.client}</dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Project Manager</dt>
                <dd className="mt-0.5 font-semibold text-[#172B4D]">{selectedProject.manager}</dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Site Location</dt>
                <dd className="mt-0.5 font-semibold text-[#172B4D]">{selectedProject.location}</dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Timeline</dt>
                <dd className="tabular-nums mt-0.5 font-semibold text-[#172B4D]">
                  {selectedProject.startDate} → {selectedProject.endDate}
                </dd>
              </div>
            </dl>

            <div>
              <h3 className="text-sm font-semibold text-[#172B4D]">Milestone Tracking</h3>
              <div className="mt-3 space-y-2.5">
                {selectedProject.milestones.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] bg-white px-4 py-3"
                  >
                    <div className="flex items-start gap-2.5">
                      {m.status === 'Completed' ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      ) : (
                        <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#0D9488]" />
                      )}
                      <div>
                        <div className="text-xs font-semibold text-[#172B4D]">{m.name}</div>
                        <div className="tabular-nums text-[11px] text-[#64748B]">
                          Target: {m.dueDate}
                        </div>
                      </div>
                    </div>
                    <Badge
                      variant={
                        m.status === 'Completed'
                          ? 'success'
                          : m.status === 'In Progress'
                            ? 'teal'
                            : 'neutral'
                      }
                    >
                      {m.status}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </DetailDrawer>
    </div>
  );
}

import { useMemo, useState } from 'react';
import { Briefcase, Mail, Phone, Search, ShieldCheck, Users } from 'lucide-react';
import { Badge, type BadgeVariant } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { EmptyState } from '../../components/ui/StateViews';
import { SAMPLE_WORKERS, type AvailabilityStatus } from '../../data/workforceSampleData';
import { UserDirectoryPage } from '../auth/UserDirectoryPage';
import { useAuth } from '../auth/useAuth';

const AVAILABILITY_BADGE: Record<AvailabilityStatus, BadgeVariant> = {
  'On Site': 'teal',
  Available: 'success',
  Assigned: 'info',
  'On Leave': 'warning',
};

export function WorkforcePage() {
  const { user } = useAuth();
  const isAdmin = user?.roles.includes('CompanyAdmin') ?? false;

  const [tab, setTab] = useState<'directory' | 'accounts'>('directory');
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('All');
  const [availabilityFilter, setAvailabilityFilter] = useState<'All' | AvailabilityStatus>('All');

  const departments = useMemo(
    () => ['All', ...Array.from(new Set(SAMPLE_WORKERS.map((w) => w.department)))],
    [],
  );

  const filteredWorkers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SAMPLE_WORKERS.filter((w) => {
      const matchesSearch =
        !q ||
        w.fullName.toLowerCase().includes(q) ||
        w.employeeCode.toLowerCase().includes(q) ||
        w.designation.toLowerCase().includes(q) ||
        w.team.toLowerCase().includes(q) ||
        w.skills.some((s) => s.toLowerCase().includes(q));
      const matchesDept = departmentFilter === 'All' || w.department === departmentFilter;
      const matchesAvail =
        availabilityFilter === 'All' || w.availability === availabilityFilter;
      return matchesSearch && matchesDept && matchesAvail;
    });
  }, [search, departmentFilter, availabilityFilter]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Workforce"
        description="Search site personnel, skill certifications, team allocations, and system accounts."
        actions={
          isAdmin ? (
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
                onClick={() => setTab('accounts')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  tab === 'accounts'
                    ? 'bg-[#0D9488] text-white'
                    : 'text-[#64748B] hover:text-[#172B4D]'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                System Accounts (Supabase)
              </button>
            </div>
          ) : undefined
        }
      />

      {tab === 'accounts' && isAdmin ? (
        <UserDirectoryPage />
      ) : (
        <>
          <Card className="p-4">
            <div className="grid gap-3 md:grid-cols-12">
              <div className="relative md:col-span-6">
                <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#64748B]" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by name, code, designation, team, or skill..."
                  className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] py-2 pr-3 pl-9 text-sm text-[#172B4D] outline-none focus:border-[#0D9488] focus:bg-white"
                />
              </div>
              <div className="md:col-span-3">
                <select
                  value={departmentFilter}
                  onChange={(e) => setDepartmentFilter(e.target.value)}
                  aria-label="Filter by department"
                  className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
                >
                  {departments.map((d) => (
                    <option key={d} value={d}>
                      {d === 'All' ? 'All Departments' : d}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-3">
                <select
                  value={availabilityFilter}
                  onChange={(e) =>
                    setAvailabilityFilter(e.target.value as 'All' | AvailabilityStatus)
                  }
                  aria-label="Filter by availability"
                  className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
                >
                  <option value="All">All Availability</option>
                  <option value="On Site">On Site</option>
                  <option value="Assigned">Assigned</option>
                  <option value="Available">Available</option>
                  <option value="On Leave">On Leave</option>
                </select>
              </div>
            </div>
          </Card>

          {filteredWorkers.length === 0 ? (
            <EmptyState
              title="No matching personnel"
              description="Try clearing the search query or availability filter."
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSearch('');
                    setDepartmentFilter('All');
                    setAvailabilityFilter('All');
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredWorkers.map((worker) => (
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
                      <Badge variant={AVAILABILITY_BADGE[worker.availability]} dot>
                        {worker.availability}
                      </Badge>
                    </div>

                    <div className="mt-4 space-y-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#64748B]">Team</span>
                        <span className="font-medium text-[#172B4D]">{worker.team}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#64748B]">Department</span>
                        <span className="font-medium text-[#172B4D]">{worker.department}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#64748B]">Project</span>
                        <span className="truncate font-medium text-[#172B4D]">
                          {worker.activeProject}
                        </span>
                      </div>
                    </div>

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
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3 text-[11px] text-[#64748B]">
                    <span className="inline-flex items-center gap-1">
                      <Briefcase className="h-3 w-3" />
                      Reports to: {worker.reportingManager}
                    </span>
                    <div className="flex items-center gap-2">
                      <span title={worker.email} className="inline-flex items-center gap-1">
                        <Mail className="h-3 w-3" />
                      </span>
                      <span title={worker.phone} className="inline-flex items-center gap-1">
                        <Phone className="h-3 w-3" />
                      </span>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

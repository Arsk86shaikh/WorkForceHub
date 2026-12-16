import { CalendarRange, UsersRound } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Card } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { SAMPLE_TEAMS } from '../../data/workforceSampleData';

export function TeamsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Teams"
        description="Manage site crews, appointed team leads, project assignment windows, and utilization."
      />

      <div className="grid gap-4 md:grid-cols-2">
        {SAMPLE_TEAMS.map((team) => (
          <Card key={team.id} className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#142D4E] text-white">
                  <UsersRound className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-[#172B4D]">{team.name}</h2>
                  <p className="text-xs text-[#64748B]">
                    {team.department} · Lead: {team.lead}
                  </p>
                </div>
              </div>
              <Badge variant="teal">{team.memberCount} members</Badge>
            </div>

            <div className="mt-4 space-y-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Assigned Project</span>
                <span className="font-medium text-[#172B4D]">{team.assignedProject}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-[#64748B]">
                  <CalendarRange className="h-3.5 w-3.5" />
                  Assignment Window
                </span>
                <span className="tabular-nums font-medium text-[#172B4D]">
                  {team.assignmentWindow}
                </span>
              </div>
            </div>

            <div className="mt-4">
              <div className="flex justify-between text-xs">
                <span className="text-[#64748B]">Crew Utilization</span>
                <span className="tabular-nums font-semibold text-[#172B4D]">
                  {team.utilizationPct}%
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#F8FAFC] ring-1 ring-[#E2E8F0]">
                <div
                  className="h-full rounded-full bg-[#0D9488]"
                  style={{ width: `${team.utilizationPct}%` }}
                />
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

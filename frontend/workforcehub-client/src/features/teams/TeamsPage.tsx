import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CalendarRange,
  Pencil,
  Plus,
  Trash2,
  UserMinus,
  UserPlus,
  UsersRound,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { DetailDrawer } from '../../components/ui/DetailDrawer';
import { PageHeader } from '../../components/ui/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import type { Team } from '../../types/workforce';
import { parseApiError, type ParsedApiError } from '../../utils/errorParser';
import { useAuth } from '../auth/useAuth';
import { workforceApi } from '../employees/workforceApi';

const teamSchema = z.object({
  name: z.string().trim().min(2, 'Team name is required.').max(120),
  departmentId: z.string().optional().or(z.literal('')),
  teamLeadEmployeeId: z.string().optional().or(z.literal('')),
  description: z.string().max(300).optional().or(z.literal('')),
  isActive: z.boolean(),
});

const memberSchema = z.object({
  employeeId: z.string().min(1, 'Select an employee to assign.'),
  roleInTeam: z.string().trim().min(1, 'Role in team is required.').max(60),
  startDate: z.string().min(1, 'Start date is required.'),
  endDate: z.string().optional().or(z.literal('')),
});

type TeamFormValues = z.infer<typeof teamSchema>;
type MemberFormValues = z.infer<typeof memberSchema>;

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function TeamsPage() {
  const { user } = useAuth();
  const canManageTeams =
    user?.roles.some((r) => r === 'CompanyAdmin' || r === 'ProjectManager') ?? false;
  const isSupervisor = user?.roles.includes('Supervisor') ?? false;
  const canAssignMembers = canManageTeams || isSupervisor;
  const queryClient = useQueryClient();

  const [teamDrawerOpen, setTeamDrawerOpen] = useState(false);
  const [editingTeam, setEditingTeam] = useState<Team | null>(null);
  const [teamFormError, setTeamFormError] = useState<ParsedApiError | null>(null);

  const [memberDrawerTeam, setMemberDrawerTeam] = useState<Team | null>(null);
  const [memberDepartmentFilter, setMemberDepartmentFilter] = useState('');
  const [memberFormError, setMemberFormError] = useState<ParsedApiError | null>(null);
  const [rosterActionError, setRosterActionError] = useState<ParsedApiError | null>(null);
  const [workloadWarning, setWorkloadWarning] = useState<string | null>(null);

  const teamsQuery = useQuery({
    queryKey: ['teams', 'all'],
    queryFn: () => workforceApi.listTeams(true),
  });

  const hierarchyQuery = useQuery({
    queryKey: ['employees', 'hierarchy'],
    queryFn: workforceApi.getHierarchy,
  });

  const departmentsQuery = useQuery({
    queryKey: ['departments', 'active'],
    queryFn: () => workforceApi.listDepartments(false),
    enabled: canAssignMembers,
  });

  const employeesQuery = useQuery({
    queryKey: ['employees', 'active-team-options'],
    queryFn: () =>
      workforceApi.listEmployees({ page: 1, pageSize: 100, employmentStatus: 'Active' }),
    enabled: canAssignMembers,
  });

  const teamForm = useForm<TeamFormValues>({
    resolver: zodResolver(teamSchema),
    defaultValues: {
      name: '',
      departmentId: '',
      teamLeadEmployeeId: '',
      description: '',
      isActive: true,
    },
  });

  const memberForm = useForm<MemberFormValues>({
    resolver: zodResolver(memberSchema),
    defaultValues: {
      employeeId: '',
      roleInTeam: 'Member',
      startDate: todayIsoDate(),
      endDate: '',
    },
  });

  const saveTeamMutation = useMutation({
    mutationFn: (values: TeamFormValues) => {
      const payload = {
        name: values.name,
        departmentId: values.departmentId || null,
        teamLeadEmployeeId: values.teamLeadEmployeeId || null,
        description: values.description?.trim() || null,
        isActive: values.isActive,
      };
      return editingTeam
        ? workforceApi.updateTeam(editingTeam.id, payload)
        : workforceApi.createTeam(payload);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['teams'] });
      await queryClient.invalidateQueries({ queryKey: ['employees'] });
      setTeamFormError(null);
      setTeamDrawerOpen(false);
      setEditingTeam(null);
    },
    onError: (err) => {
      setTeamFormError(parseApiError(err, 'Could not save team.'));
    },
  });

  const addMemberMutation = useMutation({
    mutationFn: ({ teamId, values }: { teamId: string; values: MemberFormValues }) =>
      workforceApi.addTeamMember(teamId, {
        employeeId: values.employeeId,
        roleInTeam: values.roleInTeam,
        startDate: values.startDate,
        endDate: values.endDate || null,
      }),
    onSuccess: async (res) => {
      await queryClient.invalidateQueries({ queryKey: ['teams'] });
      await queryClient.invalidateQueries({ queryKey: ['employees'] });
      setMemberFormError(null);
      setWorkloadWarning(res.workloadWarning);
      setMemberDrawerTeam(null);
    },
    onError: (err) => {
      setMemberFormError(parseApiError(err, 'Could not assign team member.'));
    },
  });

  const endMemberMutation = useMutation({
    mutationFn: ({ teamId, memberId }: { teamId: string; memberId: string }) =>
      workforceApi.endTeamMember(teamId, memberId, todayIsoDate()),
    onSuccess: async () => {
      setRosterActionError(null);
      await queryClient.invalidateQueries({ queryKey: ['teams'] });
      await queryClient.invalidateQueries({ queryKey: ['employees'] });
    },
    onError: (err) => {
      setRosterActionError(parseApiError(err, 'Could not end team assignment.'));
    },
  });

  const removeMemberMutation = useMutation({
    mutationFn: ({ teamId, memberId }: { teamId: string; memberId: string }) =>
      workforceApi.removeTeamMember(teamId, memberId),
    onSuccess: async () => {
      setRosterActionError(null);
      await queryClient.invalidateQueries({ queryKey: ['teams'] });
      await queryClient.invalidateQueries({ queryKey: ['employees'] });
    },
    onError: (err) => {
      setRosterActionError(parseApiError(err, 'Could not remove team member.'));
    },
  });

  function openCreateTeam() {
    setEditingTeam(null);
    setTeamFormError(null);
    teamForm.reset({
      name: '',
      departmentId: '',
      teamLeadEmployeeId: '',
      description: '',
      isActive: true,
    });
    setTeamDrawerOpen(true);
  }

  function openEditTeam(team: Team) {
    setEditingTeam(team);
    setTeamFormError(null);
    teamForm.reset({
      name: team.name,
      departmentId: team.departmentId ?? '',
      teamLeadEmployeeId: team.teamLeadEmployeeId ?? '',
      description: team.description ?? '',
      isActive: team.isActive,
    });
    setTeamDrawerOpen(true);
  }

  function openAssignMember(team: Team) {
    setMemberDrawerTeam(team);
    setMemberDepartmentFilter(team.departmentId ?? '');
    setMemberFormError(null);
    memberForm.reset({
      employeeId: '',
      roleInTeam: 'Member',
      startDate: todayIsoDate(),
      endDate: '',
    });
  }

  const teams = teamsQuery.data ?? [];
  const departments = departmentsQuery.data ?? [];
  const activeEmployees = employeesQuery.data?.items ?? [];
  const currentEmployee = activeEmployees.find((e) => e.userId === user?.id) ?? null;
  const hierarchyDepartments = hierarchyQuery.data?.departments ?? [];
  const filteredDrawerEmployees = memberDepartmentFilter
    ? activeEmployees.filter((e) => e.departmentId === memberDepartmentFilter)
    : activeEmployees;

  function canEditTeamMembers(team: Team): boolean {
    if (canManageTeams) return true;
    return isSupervisor && Boolean(currentEmployee && team.teamLeadEmployeeId === currentEmployee.id);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Teams"
        description="Organize site crews, appoint team leads, and track time-bounded member assignments."
        actions={
          canManageTeams ? (
            <Button variant="primary" size="sm" onClick={openCreateTeam}>
              <Plus className="h-3.5 w-3.5" />
              Create Team
            </Button>
          ) : undefined
        }
      />

      {rosterActionError && (
        <ErrorState
          title={rosterActionError.title}
          message={rosterActionError.detail}
          onRetry={() => setRosterActionError(null)}
        />
      )}

      {workloadWarning && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div className="flex-1">{workloadWarning}</div>
          <button
            type="button"
            onClick={() => setWorkloadWarning(null)}
            className="text-amber-700 hover:text-amber-950"
          >
            Dismiss
          </button>
        </div>
      )}

      {hierarchyDepartments.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {hierarchyDepartments.map((dept) => (
            <Card key={dept.departmentId ?? 'unassigned'} className="p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge variant="navy">{dept.departmentCode}</Badge>
                  <span className="text-xs font-semibold text-[#172B4D]">{dept.departmentName}</span>
                </div>
                <Badge variant="teal">{dept.totalEmployees} staff</Badge>
              </div>
              <div className="mt-2 text-[11px] text-[#64748B]">
                {dept.supervisorCount} supervisor(s) · {dept.teamCount} team(s)
                {dept.supervisors.length > 0 && (
                  <div className="mt-1.5 space-y-1">
                    {dept.supervisors.slice(0, 2).map((sup) => (
                      <div key={sup.employeeId} className="flex justify-between text-[#172B4D]">
                        <span className="truncate">{sup.fullName}</span>
                        <span className="tabular-nums text-[#0D9488]">
                          {sup.totalEmployeesUnderSupervisor} under lead
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {teamsQuery.isLoading ? (
        <LoadingState message="Loading teams and crew rosters..." />
      ) : teamsQuery.isError ? (
        <ErrorState
          title="Could not load teams"
          message={parseApiError(teamsQuery.error).detail}
          onRetry={() => void teamsQuery.refetch()}
        />
      ) : teams.length === 0 ? (
        <EmptyState
          title="No teams created yet"
          description="Create your first team and assign active employees from the workforce directory."
          action={
            canManageTeams ? (
              <Button variant="primary" size="sm" onClick={openCreateTeam}>
                <Plus className="h-3.5 w-3.5" />
                Create First Team
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {teams.map((team) => (
            <Card key={team.id} className="flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#142D4E] text-white">
                      <UsersRound className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-base font-semibold text-[#172B4D]">{team.name}</h2>
                        {!team.isActive && <Badge variant="neutral">Inactive</Badge>}
                      </div>
                      <p className="text-xs text-[#64748B]">
                        {team.departmentName ?? 'General Operations'} · Lead:{' '}
                        {team.teamLeadName ?? 'Unassigned'}
                      </p>
                    </div>
                  </div>
                  <Badge variant="teal">{team.activeMemberCount} active</Badge>
                </div>

                {team.description && (
                  <p className="mt-3 text-xs text-[#64748B]">{team.description}</p>
                )}

                <div className="mt-4 space-y-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                    <span>Crew Roster ({team.members.length} total assignments)</span>
                    <span className="inline-flex items-center gap-1 font-normal normal-case">
                      <CalendarRange className="h-3 w-3" />
                      Start / End Dates
                    </span>
                  </div>

                  {team.members.length === 0 ? (
                    <p className="py-2 text-xs text-[#64748B]">No members assigned yet.</p>
                  ) : (
                    <div className="divide-y divide-[#E2E8F0]">
                      {team.members.map((member) => (
                        <div
                          key={member.id}
                          className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
                        >
                          <div>
                            <div className="font-semibold text-[#172B4D]">
                              {member.employeeName}{' '}
                              <span className="tabular-nums font-normal text-[#0D9488]">
                                ({member.employeeCode})
                              </span>
                            </div>
                            <div className="text-[11px] text-[#64748B]">
                              {member.roleInTeam} · {member.designation} ·{' '}
                              <span className="tabular-nums">
                                {member.startDate} → {member.endDate ?? 'Present'}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <Badge variant={member.isActive ? 'success' : 'neutral'}>
                              {member.isActive ? 'Active' : 'Ended'}
                            </Badge>
                            {canEditTeamMembers(team) && (
                              <>
                                {member.isActive && (
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    disabled={endMemberMutation.isPending}
                                    onClick={() =>
                                      endMemberMutation.mutate({
                                        teamId: team.id,
                                        memberId: member.id,
                                      })
                                    }
                                  >
                                    <UserMinus className="h-3 w-3" />
                                    End
                                  </Button>
                                )}
                                <Button
                                  variant="danger"
                                  size="sm"
                                  disabled={removeMemberMutation.isPending}
                                  onClick={() =>
                                    removeMemberMutation.mutate({
                                      teamId: team.id,
                                      memberId: member.id,
                                    })
                                  }
                                >
                                  <Trash2 className="h-3 w-3" />
                                  Remove
                                </Button>
                              </>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {(canManageTeams || canEditTeamMembers(team)) && (
                <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-[#E2E8F0] pt-3">
                  {canManageTeams && (
                    <Button variant="secondary" size="sm" onClick={() => openEditTeam(team)}>
                      <Pencil className="h-3 w-3" />
                      Edit Team
                    </Button>
                  )}
                  {team.isActive && canEditTeamMembers(team) && (
                    <Button variant="primary" size="sm" onClick={() => openAssignMember(team)}>
                      <UserPlus className="h-3 w-3" />
                      Assign Member
                    </Button>
                  )}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      <DetailDrawer
        open={teamDrawerOpen}
        title={editingTeam ? `Edit ${editingTeam.name}` : 'Create Team'}
        subtitle="Team Structure"
        onClose={() => setTeamDrawerOpen(false)}
      >
        <form
          onSubmit={teamForm.handleSubmit((values) => saveTeamMutation.mutate(values))}
          className="space-y-4"
          noValidate
        >
          {teamFormError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              <div className="font-semibold">{teamFormError.title}</div>
              <div>{teamFormError.detail}</div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#172B4D]">Team Name</label>
            <input
              type="text"
              placeholder="e.g. Structural Alpha Crew"
              {...teamForm.register('name')}
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
            />
            {teamForm.formState.errors.name && (
              <p className="mt-1 text-xs text-rose-700">
                {teamForm.formState.errors.name.message}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172B4D]">Department</label>
            <select
              {...teamForm.register('departmentId')}
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
            >
              <option value="">General Operations</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172B4D]">
              Team Lead (Supervisor / Project Manager)
            </label>
            <select
              {...teamForm.register('teamLeadEmployeeId')}
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
            >
              <option value="">Unassigned</option>
              {activeEmployees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.fullName} ({emp.employeeCode}) — {emp.designation}
                  {emp.departmentName ? ` · ${emp.departmentName}` : ''}
                </option>
              ))}
            </select>
            <p className="mt-1 text-[11px] text-[#64748B]">
              Appoint a Supervisor as Team Lead so they can assign department employees to this team. Missing a registered user? Use <strong className="text-[#172B4D]">Sync Login Accounts</strong> in Workforce.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172B4D]">Description</label>
            <textarea
              rows={3}
              placeholder="Primary scope, site coverage, or specialization..."
              {...teamForm.register('description')}
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
            />
          </div>

          {editingTeam && (
            <label className="flex items-center gap-2 text-xs font-medium text-[#172B4D]">
              <input
                type="checkbox"
                {...teamForm.register('isActive')}
                className="h-4 w-4 rounded border-[#E2E8F0] accent-[#0D9488]"
              />
              Team is active
            </label>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setTeamDrawerOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={saveTeamMutation.isPending}
            >
              {saveTeamMutation.isPending
                ? 'Saving...'
                : editingTeam
                  ? 'Save Changes'
                  : 'Create Team'}
            </Button>
          </div>
        </form>
      </DetailDrawer>

      <DetailDrawer
        open={Boolean(memberDrawerTeam)}
        title={`Assign Member to ${memberDrawerTeam?.name ?? 'Team'}`}
        subtitle="Crew Assignment"
        onClose={() => setMemberDrawerTeam(null)}
      >
        <form
          onSubmit={memberForm.handleSubmit((values) => {
            if (!memberDrawerTeam) return;
            addMemberMutation.mutate({ teamId: memberDrawerTeam.id, values });
          })}
          className="space-y-4"
          noValidate
        >
          {memberFormError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              <div className="font-semibold">{memberFormError.title}</div>
              <div>{memberFormError.detail}</div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#172B4D]">
              Filter by Department
            </label>
            <select
              value={memberDepartmentFilter}
              onChange={(e) => {
                setMemberDepartmentFilter(e.target.value);
                memberForm.setValue('employeeId', '');
              }}
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488] focus:bg-white"
            >
              <option value="">All Departments ({activeEmployees.length})</option>
              {departments.map((d) => {
                const deptCount = activeEmployees.filter((emp) => emp.departmentId === d.id).length;
                return (
                  <option key={d.id} value={d.id}>
                    {d.name} ({deptCount})
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172B4D]">Employee</label>
            <select
              {...memberForm.register('employeeId')}
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
            >
              <option value="">
                {filteredDrawerEmployees.length === 0
                  ? 'No active employees in selected department'
                  : 'Select active employee...'}
              </option>
              {filteredDrawerEmployees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.fullName} ({emp.employeeCode}) — {emp.designation}
                  {emp.departmentName ? ` · ${emp.departmentName}` : ''}
                  {emp.managerName ? ` · Under: ${emp.managerName}` : ''} · {emp.activeTeamCount}{' '}
                  team(s)
                </option>
              ))}
            </select>
            {memberForm.formState.errors.employeeId && (
              <p className="mt-1 text-xs text-rose-700">
                {memberForm.formState.errors.employeeId.message}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172B4D]">Role in Team</label>
            <input
              type="text"
              placeholder="e.g. Site Supervisor, Rigger, Electrician"
              {...memberForm.register('roleInTeam')}
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
            />
            {memberForm.formState.errors.roleInTeam && (
              <p className="mt-1 text-xs text-rose-700">
                {memberForm.formState.errors.roleInTeam.message}
              </p>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#172B4D]">Start Date</label>
              <input
                type="date"
                {...memberForm.register('startDate')}
                className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
              />
              {memberForm.formState.errors.startDate && (
                <p className="mt-1 text-xs text-rose-700">
                  {memberForm.formState.errors.startDate.message}
                </p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172B4D]">
                End Date (Optional)
              </label>
              <input
                type="date"
                {...memberForm.register('endDate')}
                className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setMemberDrawerTeam(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={addMemberMutation.isPending}
            >
              {addMemberMutation.isPending ? 'Assigning...' : 'Assign Member'}
            </Button>
          </div>
        </form>
      </DetailDrawer>
    </div>
  );
}

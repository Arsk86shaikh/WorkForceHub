using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using WorkForceHub.Application.Common;
using WorkForceHub.Application.Features.Teams;
using WorkForceHub.Domain.Entities;
using WorkForceHub.Domain.Enums;
using WorkForceHub.Infrastructure.Persistence;

namespace WorkForceHub.Infrastructure.Services;

public sealed class TeamService(
    ApplicationDbContext dbContext,
    ILogger<TeamService> logger) : ITeamService
{
    public async Task<IReadOnlyList<TeamDto>> ListAsync(
        bool includeInactive,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);

        var query = dbContext.Teams
            .AsNoTracking()
            .Where(t => t.CompanyId == company.Id);

        if (!includeInactive)
        {
            query = query.Where(t => t.IsActive);
        }

        var teams = await query
            .OrderBy(t => t.Name)
            .ToListAsync(cancellationToken);

        return await MapTeamsAsync(teams, cancellationToken);
    }

    public async Task<Result<TeamDto>> GetByIdAsync(Guid id, CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var team = await dbContext.Teams
            .AsNoTracking()
            .SingleOrDefaultAsync(t => t.Id == id && t.CompanyId == company.Id, cancellationToken);

        if (team is null)
        {
            return Result<TeamDto>.NotFound("Team not found.");
        }

        var mapped = await MapTeamsAsync([team], cancellationToken);
        return Result<TeamDto>.Success(mapped[0]);
    }

    public async Task<Result<TeamDto>> CreateAsync(
        CreateTeamRequest request,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);

        var validation = await ValidateTeamAsync(
            company.Id,
            teamId: null,
            request.Name,
            request.DepartmentId,
            request.TeamLeadEmployeeId,
            cancellationToken);

        if (validation.IsFailure)
        {
            return Result<TeamDto>.Failure(validation.Error!);
        }

        var team = Team.Create(
            company.Id,
            request.Name,
            request.DepartmentId,
            request.TeamLeadEmployeeId,
            request.Description,
            DateTimeOffset.UtcNow);

        dbContext.Teams.Add(team);
        await dbContext.SaveChangesAsync(cancellationToken);

        logger.LogInformation("Created team {TeamId} ({Name}).", team.Id, team.Name);
        var mapped = await MapTeamsAsync([team], cancellationToken);
        return Result<TeamDto>.Success(mapped[0]);
    }

    public async Task<Result<TeamDto>> UpdateAsync(
        Guid id,
        UpdateTeamRequest request,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var team = await dbContext.Teams
            .SingleOrDefaultAsync(t => t.Id == id && t.CompanyId == company.Id, cancellationToken);

        if (team is null)
        {
            return Result<TeamDto>.NotFound("Team not found.");
        }

        var validation = await ValidateTeamAsync(
            company.Id,
            teamId: id,
            request.Name,
            request.DepartmentId,
            request.TeamLeadEmployeeId,
            cancellationToken);

        if (validation.IsFailure)
        {
            return Result<TeamDto>.Failure(validation.Error!);
        }

        var now = DateTimeOffset.UtcNow;
        team.Update(request.Name, request.DepartmentId, request.TeamLeadEmployeeId, request.Description, now);
        team.SetActive(request.IsActive, now);
        await dbContext.SaveChangesAsync(cancellationToken);

        var mapped = await MapTeamsAsync([team], cancellationToken);
        return Result<TeamDto>.Success(mapped[0]);
    }

    public async Task<Result<TeamMemberAssignmentResultDto>> AddMemberAsync(
        Guid teamId,
        AddTeamMemberRequest request,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);

        var team = await dbContext.Teams
            .AsNoTracking()
            .SingleOrDefaultAsync(t => t.Id == teamId && t.CompanyId == company.Id, cancellationToken);

        if (team is null)
        {
            return Result<TeamMemberAssignmentResultDto>.NotFound("Team not found.");
        }

        if (!await CanManageTeamMembersAsync(company.Id, team.TeamLeadEmployeeId, currentUserId, roles, cancellationToken))
        {
            return Result<TeamMemberAssignmentResultDto>.Forbidden(
                "Supervisors can only add members to teams where they are the appointed team lead.");
        }

        if (!team.IsActive)
        {
            return Result<TeamMemberAssignmentResultDto>.Validation("Cannot add members to an inactive team.");
        }

        var employee = await dbContext.Employees
            .AsNoTracking()
            .SingleOrDefaultAsync(e => e.Id == request.EmployeeId && e.CompanyId == company.Id, cancellationToken);

        if (employee is null || employee.EmploymentStatus == EmploymentStatus.Inactive)
        {
            return Result<TeamMemberAssignmentResultDto>.Validation("Selected employee does not exist or is inactive.");
        }

        if (request.EndDate.HasValue && request.EndDate.Value < request.StartDate)
        {
            return Result<TeamMemberAssignmentResultDto>.Validation("End date cannot precede start date.");
        }

        var existingAssignments = await dbContext.TeamMembers
            .AsNoTracking()
            .Where(tm => tm.EmployeeId == employee.Id)
            .ToListAsync(cancellationToken);

        var overlappingSameTeam = existingAssignments.Any(
            tm => tm.TeamId == teamId && tm.Overlaps(request.StartDate, request.EndDate));

        if (overlappingSameTeam)
        {
            return Result<TeamMemberAssignmentResultDto>.Conflict(
                $"{employee.FullName} already has an overlapping assignment in team '{team.Name}'.");
        }

        var overlappingOtherTeamIds = existingAssignments
            .Where(tm => tm.TeamId != teamId && tm.Overlaps(request.StartDate, request.EndDate))
            .Select(tm => tm.TeamId)
            .Distinct()
            .ToArray();

        string? warning = null;
        if (overlappingOtherTeamIds.Length > 0)
        {
            var otherTeamNames = await dbContext.Teams
                .AsNoTracking()
                .Where(t => overlappingOtherTeamIds.Contains(t.Id))
                .Select(t => t.Name)
                .ToListAsync(cancellationToken);

            warning = $"Concurrent assignment notice: {employee.FullName} is already assigned to {string.Join(", ", otherTeamNames)} during overlapping dates.";
        }

        var member = TeamMember.Create(
            teamId,
            employee.Id,
            request.RoleInTeam,
            request.StartDate,
            request.EndDate,
            DateTimeOffset.UtcNow);

        dbContext.TeamMembers.Add(member);
        await dbContext.SaveChangesAsync(cancellationToken);

        logger.LogInformation(
            "Added Employee {EmployeeId} to Team {TeamId} starting {StartDate}.",
            employee.Id,
            teamId,
            request.StartDate);

        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var dto = ToMemberDto(member, employee, today);
        return Result<TeamMemberAssignmentResultDto>.Success(new TeamMemberAssignmentResultDto(dto, warning));
    }

    public async Task<Result<TeamMemberDto>> EndMemberAsync(
        Guid teamId,
        Guid memberId,
        EndTeamMemberRequest request,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);

        var team = await dbContext.Teams
            .AsNoTracking()
            .SingleOrDefaultAsync(t => t.Id == teamId && t.CompanyId == company.Id, cancellationToken);

        if (team is null)
        {
            return Result<TeamMemberDto>.NotFound("Team not found.");
        }

        if (!await CanManageTeamMembersAsync(company.Id, team.TeamLeadEmployeeId, currentUserId, roles, cancellationToken))
        {
            return Result<TeamMemberDto>.Forbidden(
                "Supervisors can only update members on teams where they are the appointed team lead.");
        }

        var member = await dbContext.TeamMembers
            .SingleOrDefaultAsync(tm => tm.Id == memberId && tm.TeamId == teamId, cancellationToken);

        if (member is null)
        {
            return Result<TeamMemberDto>.NotFound("Team membership not found.");
        }

        try
        {
            member.EndMembership(request.EndDate, DateTimeOffset.UtcNow);
        }
        catch (ArgumentException ex)
        {
            return Result<TeamMemberDto>.Validation(ex.Message);
        }

        await dbContext.SaveChangesAsync(cancellationToken);

        var employee = await dbContext.Employees
            .AsNoTracking()
            .SingleAsync(e => e.Id == member.EmployeeId, cancellationToken);

        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        return Result<TeamMemberDto>.Success(ToMemberDto(member, employee, today));
    }

    public async Task<Result> RemoveMemberAsync(
        Guid teamId,
        Guid memberId,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);

        var team = await dbContext.Teams
            .AsNoTracking()
            .SingleOrDefaultAsync(t => t.Id == teamId && t.CompanyId == company.Id, cancellationToken);

        if (team is null)
        {
            return Result.NotFound("Team not found.");
        }

        if (!await CanManageTeamMembersAsync(company.Id, team.TeamLeadEmployeeId, currentUserId, roles, cancellationToken))
        {
            return Result.Forbidden(
                "Supervisors can only remove members from teams where they are the appointed team lead.");
        }

        var member = await dbContext.TeamMembers
            .SingleOrDefaultAsync(tm => tm.Id == memberId && tm.TeamId == teamId, cancellationToken);

        if (member is null)
        {
            return Result.NotFound("Team membership not found.");
        }

        dbContext.TeamMembers.Remove(member);
        await dbContext.SaveChangesAsync(cancellationToken);

        logger.LogInformation("Removed team membership {MemberId} from Team {TeamId}.", memberId, teamId);
        return Result.Success();
    }

    private async Task<bool> CanManageTeamMembersAsync(
        Guid companyId,
        Guid? teamLeadEmployeeId,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken)
    {
        if (roles.Contains(AppRoles.CompanyAdmin, StringComparer.Ordinal) ||
            roles.Contains(AppRoles.ProjectManager, StringComparer.Ordinal))
        {
            return true;
        }

        if (!roles.Contains(AppRoles.Supervisor, StringComparer.Ordinal) || !teamLeadEmployeeId.HasValue)
        {
            return false;
        }

        var currentEmployeeId = await dbContext.Employees
            .AsNoTracking()
            .Where(e => e.CompanyId == companyId && e.UserId == currentUserId && e.EmploymentStatus != EmploymentStatus.Inactive)
            .Select(e => (Guid?)e.Id)
            .FirstOrDefaultAsync(cancellationToken);

        return currentEmployeeId.HasValue && currentEmployeeId.Value == teamLeadEmployeeId.Value;
    }

    private async Task<Result> ValidateTeamAsync(
        Guid companyId,
        Guid? teamId,
        string name,
        Guid? departmentId,
        Guid? teamLeadEmployeeId,
        CancellationToken cancellationToken)
    {
        var trimmedName = name.Trim();
        var duplicate = await dbContext.Teams
            .AsNoTracking()
            .AnyAsync(
                t => t.CompanyId == companyId &&
                     t.Name.ToLower() == trimmedName.ToLower() &&
                     t.Id != teamId,
                cancellationToken);

        if (duplicate)
        {
            return Result.Conflict($"A team named '{trimmedName}' already exists.");
        }

        if (departmentId.HasValue)
        {
            var deptExists = await dbContext.Departments
                .AsNoTracking()
                .AnyAsync(d => d.Id == departmentId.Value && d.CompanyId == companyId, cancellationToken);

            if (!deptExists)
            {
                return Result.Validation("Selected department does not exist.");
            }
        }

        if (teamLeadEmployeeId.HasValue)
        {
            var lead = await dbContext.Employees
                .AsNoTracking()
                .SingleOrDefaultAsync(e => e.Id == teamLeadEmployeeId.Value && e.CompanyId == companyId, cancellationToken);

            if (lead is null || lead.EmploymentStatus == EmploymentStatus.Inactive)
            {
                return Result.Validation("Selected team lead does not exist or is inactive.");
            }
        }

        return Result.Success();
    }

    private async Task<IReadOnlyList<TeamDto>> MapTeamsAsync(
        IReadOnlyList<Team> teams,
        CancellationToken cancellationToken)
    {
        if (teams.Count == 0)
        {
            return [];
        }

        var teamIds = teams.Select(t => t.Id).ToArray();
        var deptIds = teams
            .Where(t => t.DepartmentId.HasValue)
            .Select(t => t.DepartmentId!.Value)
            .Distinct()
            .ToArray();

        var leadIds = teams
            .Where(t => t.TeamLeadEmployeeId.HasValue)
            .Select(t => t.TeamLeadEmployeeId!.Value)
            .Distinct()
            .ToArray();

        var departments = deptIds.Length == 0
            ? new Dictionary<Guid, string>()
            : await dbContext.Departments
                .AsNoTracking()
                .Where(d => deptIds.Contains(d.Id))
                .ToDictionaryAsync(d => d.Id, d => d.Name, cancellationToken);

        var leads = leadIds.Length == 0
            ? new Dictionary<Guid, string>()
            : await dbContext.Employees
                .AsNoTracking()
                .Where(e => leadIds.Contains(e.Id))
                .ToDictionaryAsync(e => e.Id, e => e.FullName, cancellationToken);

        var memberships = await dbContext.TeamMembers
            .AsNoTracking()
            .Where(tm => teamIds.Contains(tm.TeamId))
            .OrderByDescending(tm => tm.StartDate)
            .ToListAsync(cancellationToken);

        var memberEmpIds = memberships.Select(m => m.EmployeeId).Distinct().ToArray();
        var memberEmployees = memberEmpIds.Length == 0
            ? new Dictionary<Guid, Employee>()
            : await dbContext.Employees
                .AsNoTracking()
                .Where(e => memberEmpIds.Contains(e.Id))
                .ToDictionaryAsync(e => e.Id, cancellationToken);

        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var membersByTeam = memberships
            .GroupBy(m => m.TeamId)
            .ToDictionary(
                g => g.Key,
                g => g.Where(m => memberEmployees.ContainsKey(m.EmployeeId))
                    .Select(m => ToMemberDto(m, memberEmployees[m.EmployeeId], today))
                    .ToList());

        return teams.Select(t =>
        {
            var members = membersByTeam.GetValueOrDefault(t.Id, []);
            return new TeamDto(
                t.Id,
                t.CompanyId,
                t.Name,
                t.DepartmentId,
                t.DepartmentId.HasValue ? departments.GetValueOrDefault(t.DepartmentId.Value) : null,
                t.TeamLeadEmployeeId,
                t.TeamLeadEmployeeId.HasValue ? leads.GetValueOrDefault(t.TeamLeadEmployeeId.Value) : null,
                t.Description,
                t.IsActive,
                members.Count(m => m.IsActive),
                members,
                t.UpdatedAtUtc);
        }).ToList();
    }

    private static TeamMemberDto ToMemberDto(TeamMember member, Employee employee, DateOnly today) => new(
        member.Id,
        member.TeamId,
        member.EmployeeId,
        employee.EmployeeCode,
        employee.FullName,
        employee.Designation,
        employee.Availability,
        member.RoleInTeam,
        member.StartDate,
        member.EndDate,
        member.IsActiveOn(today));
}

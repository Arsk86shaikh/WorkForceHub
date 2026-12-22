using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using WorkForceHub.Application.Common;
using WorkForceHub.Application.Features.Projects;
using WorkForceHub.Domain.Entities;
using WorkForceHub.Domain.Enums;
using WorkForceHub.Infrastructure.Persistence;

namespace WorkForceHub.Infrastructure.Services;

public sealed class ProjectService(
    ApplicationDbContext dbContext,
    ILogger<ProjectService> logger) : IProjectService
{
    public async Task<PagedResult<ProjectSummaryDto>> ListAsync(
        ProjectQueryParams query,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var (safePage, safeSize) = PagedResult<ProjectSummaryDto>.Normalize(query.Page, query.PageSize);

        var isAdmin = roles.Contains(AppRoles.CompanyAdmin, StringComparer.Ordinal);
        var isClient = roles.Contains(AppRoles.Client, StringComparer.Ordinal) && !isAdmin;

        var baseQuery = dbContext.Projects
            .AsNoTracking()
            .Where(p => p.CompanyId == company.Id);

        if (!isAdmin)
        {
            if (isClient)
            {
                var linkedClientIds = await dbContext.ClientUsers
                    .AsNoTracking()
                    .Where(cu => cu.UserId == currentUserId && cu.IsActive)
                    .Select(cu => cu.ClientId)
                    .ToArrayAsync(cancellationToken);

                if (linkedClientIds.Length == 0)
                {
                    return new PagedResult<ProjectSummaryDto>([], safePage, safeSize, 0);
                }

                baseQuery = baseQuery.Where(p =>
                    p.Status != ProjectStatus.Archived &&
                    p.ClientId.HasValue &&
                    linkedClientIds.Contains(p.ClientId.Value));
            }
            else
            {
                var employeeId = await ResolveActiveEmployeeIdAsync(company.Id, currentUserId, cancellationToken);
                if (!employeeId.HasValue)
                {
                    return new PagedResult<ProjectSummaryDto>([], safePage, safeSize, 0);
                }

                var empId = employeeId.Value;
                var memberProjectIds = await dbContext.ProjectMembers
                    .AsNoTracking()
                    .Where(pm => pm.EmployeeId == empId && pm.LeftAtUtc == null)
                    .Select(pm => pm.ProjectId)
                    .ToArrayAsync(cancellationToken);

                baseQuery = baseQuery.Where(p =>
                    p.ManagerEmployeeId == empId || memberProjectIds.Contains(p.Id));
            }
        }

        if (query.Status.HasValue)
        {
            baseQuery = baseQuery.Where(p => p.Status == query.Status.Value);
        }

        if (query.Priority.HasValue)
        {
            baseQuery = baseQuery.Where(p => p.Priority == query.Priority.Value);
        }

        if (query.ClientId.HasValue)
        {
            baseQuery = baseQuery.Where(p => p.ClientId == query.ClientId.Value);
        }

        if (query.DepartmentId.HasValue)
        {
            baseQuery = baseQuery.Where(p => p.DepartmentId == query.DepartmentId.Value);
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLowerInvariant();
            var matchingClientIds = await dbContext.Clients
                .AsNoTracking()
                .Where(c => c.CompanyId == company.Id && c.Name.ToLower().Contains(term))
                .Select(c => c.Id)
                .ToArrayAsync(cancellationToken);

            baseQuery = baseQuery.Where(p =>
                p.ProjectCode.ToLower().Contains(term) ||
                p.Name.ToLower().Contains(term) ||
                (p.Location != null && p.Location.ToLower().Contains(term)) ||
                (p.ClientId.HasValue && matchingClientIds.Contains(p.ClientId.Value)));
        }

        var descending = string.Equals(query.SortDir, "desc", StringComparison.OrdinalIgnoreCase);
        var sortedQuery = (query.SortBy ?? "updatedAtUtc").Trim().ToLowerInvariant() switch
        {
            "projectcode" => descending
                ? baseQuery.OrderByDescending(p => p.ProjectCode)
                : baseQuery.OrderBy(p => p.ProjectCode),
            "name" => descending
                ? baseQuery.OrderByDescending(p => p.Name)
                : baseQuery.OrderBy(p => p.Name),
            "priority" => descending
                ? baseQuery.OrderByDescending(p => p.Priority)
                : baseQuery.OrderBy(p => p.Priority),
            "status" => descending
                ? baseQuery.OrderByDescending(p => p.Status)
                : baseQuery.OrderBy(p => p.Status),
            _ => descending
                ? baseQuery.OrderByDescending(p => p.UpdatedAtUtc)
                : baseQuery.OrderBy(p => p.UpdatedAtUtc)
        };

        var totalCount = await baseQuery.CountAsync(cancellationToken);
        var projects = await sortedQuery
            .Skip((safePage - 1) * safeSize)
            .Take(safeSize)
            .ToListAsync(cancellationToken);

        var hideSensitiveInternalData = isClient;
        var hideBudget = !CanViewBudget(roles);
        var items = await MapSummariesAsync(projects, hideSensitiveInternalData, hideBudget, cancellationToken);
        return new PagedResult<ProjectSummaryDto>(items, safePage, safeSize, totalCount);
    }

    public async Task<Result<ProjectDetailDto>> GetByIdAsync(
        Guid id,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var project = await dbContext.Projects
            .AsNoTracking()
            .SingleOrDefaultAsync(p => p.Id == id && p.CompanyId == company.Id, cancellationToken);

        if (project is null)
        {
            return Result<ProjectDetailDto>.NotFound("Project not found.");
        }

        var canRead = await CanReadProjectAsync(company.Id, project, currentUserId, roles, cancellationToken);
        if (!canRead)
        {
            return Result<ProjectDetailDto>.Forbidden("You do not have access to this project.");
        }

        var isClientOnly = IsClientOnly(roles);
        var hideBudget = !CanViewBudget(roles);
        var detail = await BuildProjectDetailAsync(project, hideSensitiveInternalData: isClientOnly, hideBudget, cancellationToken);
        return Result<ProjectDetailDto>.Success(detail);
    }

    public async Task<Result<ProjectDetailDto>> CreateAsync(
        CreateProjectRequest request,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var isAdmin = roles.Contains(AppRoles.CompanyAdmin, StringComparer.Ordinal);
        var isManager = roles.Contains(AppRoles.ProjectManager, StringComparer.Ordinal);

        if (!isAdmin && !isManager)
        {
            return Result<ProjectDetailDto>.Forbidden("Only Company Admins and Project Managers can create projects.");
        }

        Guid? creatorEmpId = null;
        if (!isAdmin)
        {
            creatorEmpId = await ResolveActiveEmployeeIdAsync(company.Id, currentUserId, cancellationToken);
            if (!creatorEmpId.HasValue)
            {
                return Result<ProjectDetailDto>.Validation(
                    "Your user account must be linked to an active employee profile to create projects.");
            }
        }

        var effectiveManagerId = request.ManagerEmployeeId ?? creatorEmpId;
        var validation = await ValidateProjectInputsAsync(
            company.Id,
            projectId: null,
            request.ProjectCode,
            request.DepartmentId,
            request.ClientId,
            effectiveManagerId,
            cancellationToken);

        if (validation.IsFailure)
        {
            return Result<ProjectDetailDto>.Failure(validation.Error!);
        }

        var effectiveBudget = isAdmin ? request.Budget : 0m;
        var now = DateTimeOffset.UtcNow;
        Project project;
        try
        {
            project = Project.Create(
                company.Id,
                request.ProjectCode,
                request.Name,
                request.Description,
                request.Location,
                request.ClientId,
                effectiveManagerId,
                request.StartDate,
                request.EndDate,
                request.Priority,
                effectiveBudget,
                now,
                request.DepartmentId);
        }
        catch (ArgumentException ex)
        {
            return Result<ProjectDetailDto>.Validation(ex.Message);
        }

        dbContext.Projects.Add(project);

        // If a PM creates a project on behalf of another manager, keep the creator as an authorized Manager member.
        if (creatorEmpId.HasValue && creatorEmpId.Value != effectiveManagerId)
        {
            dbContext.ProjectMembers.Add(
                ProjectMember.Create(project.Id, creatorEmpId.Value, ProjectMemberRole.Manager, now));
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        logger.LogInformation("Created project {ProjectId} ({Code}).", project.Id, project.ProjectCode);

        var detail = await BuildProjectDetailAsync(project, hideSensitiveInternalData: false, hideBudget: !CanViewBudget(roles), cancellationToken);
        return Result<ProjectDetailDto>.Success(detail);
    }

    public async Task<Result<ProjectDetailDto>> UpdateAsync(
        Guid id,
        UpdateProjectRequest request,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var project = await dbContext.Projects
            .SingleOrDefaultAsync(p => p.Id == id && p.CompanyId == company.Id, cancellationToken);

        if (project is null)
        {
            return Result<ProjectDetailDto>.NotFound("Project not found.");
        }

        if (!await CanManageProjectAsync(company.Id, project, currentUserId, roles, cancellationToken))
        {
            return Result<ProjectDetailDto>.Forbidden("You do not have permission to update this project.");
        }

        var validation = await ValidateProjectInputsAsync(
            company.Id,
            projectId: id,
            request.ProjectCode,
            request.DepartmentId,
            request.ClientId,
            request.ManagerEmployeeId,
            cancellationToken);

        if (validation.IsFailure)
        {
            return Result<ProjectDetailDto>.Failure(validation.Error!);
        }

        var isAdmin = roles.Contains(AppRoles.CompanyAdmin, StringComparer.Ordinal);
        var effectiveBudget = isAdmin ? request.Budget : project.Budget;
        try
        {
            project.UpdateDetails(
                request.ProjectCode,
                request.Name,
                request.Description,
                request.Location,
                request.ClientId,
                request.ManagerEmployeeId,
                request.StartDate,
                request.EndDate,
                request.Priority,
                effectiveBudget,
                DateTimeOffset.UtcNow,
                request.DepartmentId);
        }
        catch (ArgumentException ex)
        {
            return Result<ProjectDetailDto>.Validation(ex.Message);
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        var detail = await BuildProjectDetailAsync(project, hideSensitiveInternalData: false, hideBudget: !CanViewBudget(roles), cancellationToken);
        return Result<ProjectDetailDto>.Success(detail);
    }

    public async Task<Result<ProjectSummaryDto>> TransitionStatusAsync(
        Guid id,
        TransitionProjectStatusRequest request,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var project = await dbContext.Projects
            .SingleOrDefaultAsync(p => p.Id == id && p.CompanyId == company.Id, cancellationToken);

        if (project is null)
        {
            return Result<ProjectSummaryDto>.NotFound("Project not found.");
        }

        if (!await CanManageProjectAsync(company.Id, project, currentUserId, roles, cancellationToken))
        {
            return Result<ProjectSummaryDto>.Forbidden("You do not have permission to transition this project's status.");
        }

        try
        {
            project.TransitionStatus(request.Status, DateTimeOffset.UtcNow);
        }
        catch (InvalidOperationException ex)
        {
            return Result<ProjectSummaryDto>.Validation(ex.Message);
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        logger.LogInformation("Transitioned Project {ProjectId} status to {Status}.", project.Id, project.Status);

        var summaries = await MapSummariesAsync([project], hideSensitiveInternalData: false, hideBudget: !CanViewBudget(roles), cancellationToken);
        return Result<ProjectSummaryDto>.Success(summaries[0]);
    }

    public async Task<Result<ProjectMemberDto>> AddMemberAsync(
        Guid projectId,
        AddProjectMemberRequest request,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var project = await dbContext.Projects
            .AsNoTracking()
            .SingleOrDefaultAsync(p => p.Id == projectId && p.CompanyId == company.Id, cancellationToken);

        if (project is null)
        {
            return Result<ProjectMemberDto>.NotFound("Project not found.");
        }

        if (!await CanManageProjectAsync(company.Id, project, currentUserId, roles, cancellationToken))
        {
            return Result<ProjectMemberDto>.Forbidden("You do not have permission to manage members for this project.");
        }

        var employee = await dbContext.Employees
            .AsNoTracking()
            .SingleOrDefaultAsync(e => e.Id == request.EmployeeId && e.CompanyId == company.Id, cancellationToken);

        if (employee is null || employee.EmploymentStatus == EmploymentStatus.Inactive)
        {
            return Result<ProjectMemberDto>.Validation("Selected employee does not exist or is inactive.");
        }

        var alreadyMember = await dbContext.ProjectMembers
            .AsNoTracking()
            .AnyAsync(pm => pm.ProjectId == projectId && pm.EmployeeId == employee.Id && pm.LeftAtUtc == null, cancellationToken);

        if (alreadyMember)
        {
            return Result<ProjectMemberDto>.Conflict($"{employee.FullName} is already an active member of this project.");
        }

        var member = ProjectMember.Create(projectId, employee.Id, request.ProjectRole, DateTimeOffset.UtcNow);
        dbContext.ProjectMembers.Add(member);
        await dbContext.SaveChangesAsync(cancellationToken);

        return Result<ProjectMemberDto>.Success(ToMemberDto(member, employee));
    }

    public async Task<Result> RemoveMemberAsync(
        Guid projectId,
        Guid memberId,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var project = await dbContext.Projects
            .AsNoTracking()
            .SingleOrDefaultAsync(p => p.Id == projectId && p.CompanyId == company.Id, cancellationToken);

        if (project is null)
        {
            return Result.NotFound("Project not found.");
        }

        if (!await CanManageProjectAsync(company.Id, project, currentUserId, roles, cancellationToken))
        {
            return Result.Forbidden("You do not have permission to manage members for this project.");
        }

        var member = await dbContext.ProjectMembers
            .SingleOrDefaultAsync(pm => pm.Id == memberId && pm.ProjectId == projectId && pm.LeftAtUtc == null, cancellationToken);

        if (member is null)
        {
            return Result.NotFound("Active project membership not found.");
        }

        member.Remove(DateTimeOffset.UtcNow);
        await dbContext.SaveChangesAsync(cancellationToken);
        return Result.Success();
    }

    public async Task<Result<MilestoneDto>> CreateMilestoneAsync(
        Guid projectId,
        CreateMilestoneRequest request,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var project = await dbContext.Projects
            .AsNoTracking()
            .SingleOrDefaultAsync(p => p.Id == projectId && p.CompanyId == company.Id, cancellationToken);

        if (project is null)
        {
            return Result<MilestoneDto>.NotFound("Project not found.");
        }

        if (!await CanManageProjectAsync(company.Id, project, currentUserId, roles, cancellationToken))
        {
            return Result<MilestoneDto>.Forbidden("You do not have permission to add milestones to this project.");
        }

        Milestone milestone;
        try
        {
            milestone = Milestone.Create(
                projectId,
                request.Name,
                request.Description,
                request.DueDate,
                DateTimeOffset.UtcNow);
        }
        catch (ArgumentException ex)
        {
            return Result<MilestoneDto>.Validation(ex.Message);
        }

        dbContext.Milestones.Add(milestone);
        await dbContext.SaveChangesAsync(cancellationToken);
        return Result<MilestoneDto>.Success(ToMilestoneDto(milestone));
    }

    public async Task<Result<MilestoneDto>> UpdateMilestoneAsync(
        Guid projectId,
        Guid milestoneId,
        UpdateMilestoneRequest request,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var project = await dbContext.Projects
            .SingleOrDefaultAsync(p => p.Id == projectId && p.CompanyId == company.Id, cancellationToken);

        if (project is null)
        {
            return Result<MilestoneDto>.NotFound("Project not found.");
        }

        if (!await CanManageProjectAsync(company.Id, project, currentUserId, roles, cancellationToken))
        {
            return Result<MilestoneDto>.Forbidden("You do not have permission to update milestones for this project.");
        }

        var milestone = await dbContext.Milestones
            .SingleOrDefaultAsync(m => m.Id == milestoneId && m.ProjectId == projectId, cancellationToken);

        if (milestone is null)
        {
            return Result<MilestoneDto>.NotFound("Milestone not found.");
        }

        var now = DateTimeOffset.UtcNow;
        try
        {
            milestone.Update(request.Name, request.Description, request.DueDate, request.Status, now);
        }
        catch (ArgumentException ex)
        {
            return Result<MilestoneDto>.Validation(ex.Message);
        }

        await dbContext.SaveChangesAsync(cancellationToken);

        // Auto-upgrade project status as milestone work progresses.
        if (request.Status is MilestoneStatus.InProgress or MilestoneStatus.Completed)
        {
            await AutoUpgradeProjectStatusAsync(project, now, cancellationToken);
        }

        return Result<MilestoneDto>.Success(ToMilestoneDto(milestone));
    }

    private async Task AutoUpgradeProjectStatusAsync(
        Project project,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        var milestones = await dbContext.Milestones
            .AsNoTracking()
            .Where(m => m.ProjectId == project.Id && m.Status != MilestoneStatus.Cancelled)
            .Select(m => m.Status)
            .ToListAsync(cancellationToken);

        var tasks = await dbContext.Tasks
            .AsNoTracking()
            .Where(t => t.ProjectId == project.Id)
            .Select(t => t.Status)
            .ToListAsync(cancellationToken);

        var hasStarted = milestones.Any(s => s is MilestoneStatus.InProgress or MilestoneStatus.Completed) ||
                         tasks.Any(s => s is WorkTaskStatus.InProgress or WorkTaskStatus.InReview or WorkTaskStatus.Completed);

        var totalItems = milestones.Count + tasks.Count;
        var completedItems = milestones.Count(s => s == MilestoneStatus.Completed) +
                             tasks.Count(s => s == WorkTaskStatus.Completed);

        var changed = false;
        if (project.Status == ProjectStatus.Planning && hasStarted)
        {
            project.TransitionStatus(ProjectStatus.Active, now);
            changed = true;
            logger.LogInformation("Auto-upgraded Project {ProjectId} status Planning -> Active.", project.Id);
        }

        if (project.Status == ProjectStatus.Active && totalItems > 0 && completedItems == totalItems)
        {
            project.TransitionStatus(ProjectStatus.Completed, now);
            changed = true;
            logger.LogInformation("Auto-upgraded Project {ProjectId} status Active -> Completed (100%).", project.Id);
        }

        if (changed)
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }
    }

    public async Task<Result<MilestoneDto>> ReviewMilestoneByClientAsync(
        Guid projectId,
        Guid milestoneId,
        ClientMilestoneReviewRequest request,
        Guid currentUserId,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var project = await dbContext.Projects
            .AsNoTracking()
            .SingleOrDefaultAsync(p => p.Id == projectId && p.CompanyId == company.Id, cancellationToken);

        if (project is null)
        {
            return Result<MilestoneDto>.NotFound("Project not found.");
        }

        var isLinkedClient = project.Status != ProjectStatus.Archived &&
            project.ClientId.HasValue &&
            await dbContext.ClientUsers
                .AsNoTracking()
                .AnyAsync(cu => cu.ClientId == project.ClientId.Value && cu.UserId == currentUserId && cu.IsActive, cancellationToken);

        if (!isLinkedClient)
        {
            return Result<MilestoneDto>.Forbidden("You do not have client portal access to review this project's milestones.");
        }

        var milestone = await dbContext.Milestones
            .SingleOrDefaultAsync(m => m.Id == milestoneId && m.ProjectId == projectId, cancellationToken);

        if (milestone is null)
        {
            return Result<MilestoneDto>.NotFound("Milestone not found.");
        }

        milestone.SubmitClientReview(request.Approved, request.Feedback, DateTimeOffset.UtcNow);
        await dbContext.SaveChangesAsync(cancellationToken);
        return Result<MilestoneDto>.Success(ToMilestoneDto(milestone));
    }

    private async Task<Result> ValidateProjectInputsAsync(
        Guid companyId,
        Guid? projectId,
        string projectCode,
        Guid? departmentId,
        Guid? clientId,
        Guid? managerEmployeeId,
        CancellationToken cancellationToken)
    {
        var normalizedCode = projectCode.Trim().ToUpperInvariant();
        var duplicateCode = await dbContext.Projects
            .AsNoTracking()
            .AnyAsync(
                p => p.CompanyId == companyId && p.ProjectCode == normalizedCode && p.Id != projectId,
                cancellationToken);

        if (duplicateCode)
        {
            return Result.Conflict($"Project code '{normalizedCode}' already exists.");
        }

        if (departmentId.HasValue)
        {
            var deptExists = await dbContext.Departments
                .AsNoTracking()
                .AnyAsync(d => d.Id == departmentId.Value && d.CompanyId == companyId && d.IsActive, cancellationToken);

            if (!deptExists)
            {
                return Result.Validation("Selected department does not exist or is inactive.");
            }
        }

        if (clientId.HasValue)
        {
            var clientExists = await dbContext.Clients
                .AsNoTracking()
                .AnyAsync(c => c.Id == clientId.Value && c.CompanyId == companyId, cancellationToken);

            if (!clientExists)
            {
                return Result.Validation("Selected client organization does not exist.");
            }
        }

        if (managerEmployeeId.HasValue)
        {
            var manager = await dbContext.Employees
                .AsNoTracking()
                .SingleOrDefaultAsync(e => e.Id == managerEmployeeId.Value && e.CompanyId == companyId, cancellationToken);

            if (manager is null || manager.EmploymentStatus == EmploymentStatus.Inactive)
            {
                return Result.Validation("Selected project manager does not exist or is inactive.");
            }

            if (!manager.UserId.HasValue)
            {
                return Result.Validation("Only employees linked to a Project Manager login account can be assigned as Project Manager.");
            }

            var isProjectManagerRole = await (from ur in dbContext.UserRoles.AsNoTracking()
                                              join r in dbContext.Roles.AsNoTracking() on ur.RoleId equals r.Id
                                              where ur.UserId == manager.UserId.Value && r.Name == AppRoles.ProjectManager
                                              select r.Id)
                .AnyAsync(cancellationToken);

            if (!isProjectManagerRole)
            {
                return Result.Validation("Selected employee does not have the Project Manager role. Supervisors and workers cannot be assigned as Project Manager.");
            }

            if (departmentId.HasValue && manager.DepartmentId.HasValue && manager.DepartmentId.Value != departmentId.Value)
            {
                return Result.Validation("Selected Project Manager belongs to a different department than this project.");
            }
        }

        return Result.Success();
    }

    private async Task<bool> CanReadProjectAsync(
        Guid companyId,
        Project project,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken)
    {
        if (roles.Contains(AppRoles.CompanyAdmin, StringComparer.Ordinal))
        {
            return true;
        }

        if (IsClientOnly(roles))
        {
            if (project.Status == ProjectStatus.Archived || !project.ClientId.HasValue)
            {
                return false;
            }

            return await dbContext.ClientUsers
                .AsNoTracking()
                .AnyAsync(
                    cu => cu.ClientId == project.ClientId.Value && cu.UserId == currentUserId && cu.IsActive,
                    cancellationToken);
        }

        var employeeId = await ResolveActiveEmployeeIdAsync(companyId, currentUserId, cancellationToken);
        if (!employeeId.HasValue)
        {
            return false;
        }

        if (project.ManagerEmployeeId == employeeId.Value)
        {
            return true;
        }

        return await dbContext.ProjectMembers
            .AsNoTracking()
            .AnyAsync(
                pm => pm.ProjectId == project.Id && pm.EmployeeId == employeeId.Value && pm.LeftAtUtc == null,
                cancellationToken);
    }

    private async Task<bool> CanManageProjectAsync(
        Guid companyId,
        Project project,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken)
    {
        if (roles.Contains(AppRoles.CompanyAdmin, StringComparer.Ordinal))
        {
            return true;
        }

        if (!roles.Contains(AppRoles.ProjectManager, StringComparer.Ordinal))
        {
            return false;
        }

        var employeeId = await ResolveActiveEmployeeIdAsync(companyId, currentUserId, cancellationToken);
        if (!employeeId.HasValue)
        {
            return false;
        }

        if (project.ManagerEmployeeId == employeeId.Value)
        {
            return true;
        }

        return await dbContext.ProjectMembers
            .AsNoTracking()
            .AnyAsync(
                pm => pm.ProjectId == project.Id &&
                      pm.EmployeeId == employeeId.Value &&
                      pm.LeftAtUtc == null &&
                      pm.ProjectRole == ProjectMemberRole.Manager,
                cancellationToken);
    }

    private async Task<Guid?> ResolveActiveEmployeeIdAsync(
        Guid companyId,
        Guid userId,
        CancellationToken cancellationToken)
    {
        return await dbContext.Employees
            .AsNoTracking()
            .Where(e => e.CompanyId == companyId &&
                        e.UserId == userId &&
                        e.EmploymentStatus != EmploymentStatus.Inactive)
            .Select(e => (Guid?)e.Id)
            .SingleOrDefaultAsync(cancellationToken);
    }

    private static bool IsClientOnly(IReadOnlyList<string> roles) =>
        roles.Contains(AppRoles.Client, StringComparer.Ordinal) &&
        !roles.Contains(AppRoles.CompanyAdmin, StringComparer.Ordinal) &&
        !roles.Contains(AppRoles.ProjectManager, StringComparer.Ordinal);

    private static bool CanViewBudget(IReadOnlyList<string> roles) =>
        roles.Contains(AppRoles.CompanyAdmin, StringComparer.Ordinal) ||
        roles.Contains(AppRoles.Client, StringComparer.Ordinal);

    private async Task<ProjectDetailDto> BuildProjectDetailAsync(
        Project project,
        bool hideSensitiveInternalData,
        bool hideBudget,
        CancellationToken cancellationToken)
    {
        var summaries = await MapSummariesAsync([project], hideSensitiveInternalData, hideBudget, cancellationToken);

        List<ProjectMemberDto> memberDtos = [];
        if (!hideSensitiveInternalData)
        {
            var members = await dbContext.ProjectMembers
                .AsNoTracking()
                .Where(pm => pm.ProjectId == project.Id && pm.LeftAtUtc == null)
                .OrderBy(pm => pm.JoinedAtUtc)
                .ToListAsync(cancellationToken);

            var empIds = members.Select(m => m.EmployeeId).Distinct().ToArray();
            var employees = empIds.Length == 0
                ? new Dictionary<Guid, Employee>()
                : await dbContext.Employees
                    .AsNoTracking()
                    .Where(e => empIds.Contains(e.Id))
                    .ToDictionaryAsync(e => e.Id, cancellationToken);

            memberDtos = members
                .Where(m => employees.ContainsKey(m.EmployeeId))
                .Select(m => ToMemberDto(m, employees[m.EmployeeId]))
                .ToList();
        }

        var milestones = await dbContext.Milestones
            .AsNoTracking()
            .Where(m => m.ProjectId == project.Id)
            .OrderBy(m => m.DueDate)
            .ThenBy(m => m.CreatedAtUtc)
            .ToListAsync(cancellationToken);

        return new ProjectDetailDto(
            summaries[0],
            memberDtos,
            milestones.Select(ToMilestoneDto).ToList());
    }

    private async Task<IReadOnlyList<ProjectSummaryDto>> MapSummariesAsync(
        IReadOnlyList<Project> projects,
        bool hideSensitiveInternalData,
        bool hideBudget,
        CancellationToken cancellationToken)
    {
        if (projects.Count == 0)
        {
            return [];
        }

        var projectIds = projects.Select(p => p.Id).ToArray();
        var clientIds = projects
            .Where(p => p.ClientId.HasValue)
            .Select(p => p.ClientId!.Value)
            .Distinct()
            .ToArray();
        var departmentIds = projects
            .Where(p => p.DepartmentId.HasValue)
            .Select(p => p.DepartmentId!.Value)
            .Distinct()
            .ToArray();
        var managerIds = projects
            .Where(p => p.ManagerEmployeeId.HasValue)
            .Select(p => p.ManagerEmployeeId!.Value)
            .Distinct()
            .ToArray();

        var clients = clientIds.Length == 0
            ? new Dictionary<Guid, string>()
            : await dbContext.Clients
                .AsNoTracking()
                .Where(c => clientIds.Contains(c.Id))
                .ToDictionaryAsync(c => c.Id, c => c.Name, cancellationToken);

        var departments = departmentIds.Length == 0
            ? new Dictionary<Guid, string>()
            : await dbContext.Departments
                .AsNoTracking()
                .Where(d => departmentIds.Contains(d.Id))
                .ToDictionaryAsync(d => d.Id, d => d.Name, cancellationToken);

        var managers = managerIds.Length == 0
            ? new Dictionary<Guid, string>()
            : await dbContext.Employees
                .AsNoTracking()
                .Where(e => managerIds.Contains(e.Id))
                .ToDictionaryAsync(e => e.Id, e => e.FullName, cancellationToken);

        var memberCounts = await dbContext.ProjectMembers
            .AsNoTracking()
            .Where(pm => projectIds.Contains(pm.ProjectId) && pm.LeftAtUtc == null)
            .GroupBy(pm => pm.ProjectId)
            .Select(g => new { ProjectId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.ProjectId, x => x.Count, cancellationToken);

        var milestones = await dbContext.Milestones
            .AsNoTracking()
            .Where(m => projectIds.Contains(m.ProjectId) && m.Status != MilestoneStatus.Cancelled)
            .Select(m => new { m.ProjectId, m.Status })
            .ToListAsync(cancellationToken);

        var milestonesByProject = milestones
            .GroupBy(m => m.ProjectId)
            .ToDictionary(g => g.Key, g => g.ToList());

        var tasks = await dbContext.Tasks
            .AsNoTracking()
            .Where(t => projectIds.Contains(t.ProjectId))
            .Select(t => new { t.ProjectId, t.Status })
            .ToListAsync(cancellationToken);

        var tasksByProject = tasks
            .GroupBy(t => t.ProjectId)
            .ToDictionary(g => g.Key, g => g.ToList());

        return projects.Select(p =>
        {
            var projMilestones = milestonesByProject.GetValueOrDefault(p.Id, []);
            var totalMilestones = projMilestones.Count;
            var completedMilestones = projMilestones.Count(m => m.Status == MilestoneStatus.Completed);

            var projTasks = tasksByProject.GetValueOrDefault(p.Id, []);
            var totalTasks = projTasks.Count;
            var completedTasks = projTasks.Count(t => t.Status == WorkTaskStatus.Completed);

            var totalItems = totalMilestones + totalTasks;
            var completedItems = completedMilestones + completedTasks;

            var progress = p.Status == ProjectStatus.Completed
                ? 100
                : totalItems > 0
                    ? (int)Math.Round(completedItems * 100.0 / totalItems)
                    : p.Status is ProjectStatus.Active or ProjectStatus.OnHold
                        ? 10
                        : 0;

            return new ProjectSummaryDto(
                p.Id,
                p.CompanyId,
                p.ProjectCode,
                p.Name,
                p.Description,
                p.Location,
                p.ClientId,
                p.ClientId.HasValue ? clients.GetValueOrDefault(p.ClientId.Value) : null,
                p.DepartmentId,
                p.DepartmentId.HasValue ? departments.GetValueOrDefault(p.DepartmentId.Value) : null,
                p.ManagerEmployeeId,
                p.ManagerEmployeeId.HasValue ? managers.GetValueOrDefault(p.ManagerEmployeeId.Value) : null,
                p.StartDate,
                p.EndDate,
                p.Status,
                p.Priority,
                hideBudget ? null : p.Budget,
                hideSensitiveInternalData ? [] : Project.GetAllowedNextStatuses(p.Status),
                progress,
                hideSensitiveInternalData ? 0 : memberCounts.GetValueOrDefault(p.Id, 0),
                totalMilestones,
                completedMilestones,
                p.UpdatedAtUtc,
                totalTasks,
                completedTasks);
        }).ToList();
    }

    private static ProjectMemberDto ToMemberDto(ProjectMember member, Employee employee) => new(
        member.Id,
        member.ProjectId,
        member.EmployeeId,
        employee.EmployeeCode,
        employee.FullName,
        employee.Designation,
        member.ProjectRole,
        member.JoinedAtUtc,
        member.LeftAtUtc,
        member.IsActive);

    private static MilestoneDto ToMilestoneDto(Milestone milestone) => new(
        milestone.Id,
        milestone.ProjectId,
        milestone.Name,
        milestone.Description,
        milestone.DueDate,
        milestone.Status,
        milestone.CompletedAtUtc,
        milestone.ClientApproved,
        milestone.ClientFeedback,
        milestone.ClientReviewedAtUtc,
        milestone.UpdatedAtUtc);
}

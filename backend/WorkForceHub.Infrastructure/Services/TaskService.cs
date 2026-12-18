using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using WorkForceHub.Application.Common;
using WorkForceHub.Application.Features.Tasks;
using WorkForceHub.Domain.Entities;
using WorkForceHub.Domain.Enums;
using WorkForceHub.Infrastructure.Persistence;

namespace WorkForceHub.Infrastructure.Services;

public sealed class TaskService(
    ApplicationDbContext dbContext,
    ILogger<TaskService> logger) : ITaskService
{
    public async Task<PagedResult<TaskSummaryDto>> ListAsync(
        TaskQueryParams query,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var (safePage, safeSize) = PagedResult<TaskSummaryDto>.Normalize(query.Page, query.PageSize);

        var isAdmin = roles.Contains(AppRoles.CompanyAdmin, StringComparer.Ordinal);

        var baseQuery = dbContext.Tasks
            .AsNoTracking()
            .Where(t => t.CompanyId == company.Id);

        if (!isAdmin)
        {
            var employeeId = await ResolveActiveEmployeeIdAsync(company.Id, currentUserId, cancellationToken);
            if (!employeeId.HasValue)
            {
                return new PagedResult<TaskSummaryDto>([], safePage, safeSize, 0);
            }

            var empId = employeeId.Value;
            var authorizedProjectIds = await GetAuthorizedProjectIdsAsync(company.Id, empId, cancellationToken);

            var isWorkerOnly =
                roles.Contains(AppRoles.Worker, StringComparer.Ordinal) &&
                !roles.Contains(AppRoles.ProjectManager, StringComparer.Ordinal) &&
                !roles.Contains(AppRoles.Supervisor, StringComparer.Ordinal);

            baseQuery = isWorkerOnly
                ? baseQuery.Where(t =>
                    authorizedProjectIds.Contains(t.ProjectId) &&
                    (t.AssignedToEmployeeId == empId || t.AssignedToEmployeeId == null))
                : baseQuery.Where(t => authorizedProjectIds.Contains(t.ProjectId));
        }

        if (query.ProjectId.HasValue)
        {
            baseQuery = baseQuery.Where(t => t.ProjectId == query.ProjectId.Value);
        }

        if (query.Status.HasValue)
        {
            baseQuery = baseQuery.Where(t => t.Status == query.Status.Value);
        }

        if (query.Priority.HasValue)
        {
            baseQuery = baseQuery.Where(t => t.Priority == query.Priority.Value);
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLowerInvariant();
            baseQuery = baseQuery.Where(t =>
                t.Title.ToLower().Contains(term) ||
                (t.Description != null && t.Description.ToLower().Contains(term)));
        }

        var totalCount = await baseQuery.CountAsync(cancellationToken);
        var rows = await baseQuery
            .OrderByDescending(t => t.UpdatedAtUtc)
            .Skip((safePage - 1) * safeSize)
            .Take(safeSize)
            .ToArrayAsync(cancellationToken);

        var dtos = await MapTasksAsync(rows, cancellationToken);
        return new PagedResult<TaskSummaryDto>(dtos, safePage, safeSize, totalCount);
    }

    public async Task<Result<TaskSummaryDto>> GetByIdAsync(
        Guid id,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var task = await dbContext.Tasks
            .AsNoTracking()
            .SingleOrDefaultAsync(t => t.Id == id && t.CompanyId == company.Id, cancellationToken);

        if (task is null)
        {
            return Result<TaskSummaryDto>.NotFound("Task not found.");
        }

        var accessError = await EnsureProjectReadAccessAsync(company.Id, task.ProjectId, currentUserId, roles, cancellationToken);
        if (accessError is not null)
        {
            return Result<TaskSummaryDto>.Failure(accessError);
        }

        var dtos = await MapTasksAsync([task], cancellationToken);
        return Result<TaskSummaryDto>.Success(dtos[0]);
    }

    public async Task<Result<TaskSummaryDto>> CreateAsync(
        CreateTaskRequest request,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var project = await dbContext.Projects
            .AsNoTracking()
            .SingleOrDefaultAsync(p => p.Id == request.ProjectId && p.CompanyId == company.Id, cancellationToken);

        if (project is null)
        {
            return Result<TaskSummaryDto>.NotFound("Target project was not found.");
        }

        var accessError = await EnsureProjectWriteAccessAsync(company.Id, project, currentUserId, roles, cancellationToken);
        if (accessError is not null)
        {
            return Result<TaskSummaryDto>.Failure(accessError);
        }

        var assigneeError = await ValidateProjectAssigneeAsync(
            company.Id,
            project,
            request.AssignedToEmployeeId,
            cancellationToken);
        if (assigneeError is not null)
        {
            return Result<TaskSummaryDto>.Failure(assigneeError);
        }

        var task = WorkTask.Create(
            company.Id,
            project.Id,
            request.Title,
            request.Description,
            request.Priority,
            request.DueDate,
            request.AssignedToEmployeeId,
            currentUserId,
            DateTimeOffset.UtcNow);

        dbContext.Tasks.Add(task);
        await dbContext.SaveChangesAsync(cancellationToken);

        logger.LogInformation("Task {TaskId} created on project {ProjectId}.", task.Id, project.Id);

        var dtos = await MapTasksAsync([task], cancellationToken);
        return Result<TaskSummaryDto>.Success(dtos[0]);
    }

    public async Task<Result<TaskSummaryDto>> UpdateAsync(
        Guid id,
        UpdateTaskRequest request,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var task = await dbContext.Tasks
            .SingleOrDefaultAsync(t => t.Id == id && t.CompanyId == company.Id, cancellationToken);

        if (task is null)
        {
            return Result<TaskSummaryDto>.NotFound("Task not found.");
        }

        var project = await dbContext.Projects
            .AsNoTracking()
            .SingleAsync(p => p.Id == task.ProjectId, cancellationToken);

        var accessError = await EnsureProjectWriteAccessAsync(company.Id, project, currentUserId, roles, cancellationToken);
        if (accessError is not null)
        {
            return Result<TaskSummaryDto>.Failure(accessError);
        }

        var assigneeError = await ValidateProjectAssigneeAsync(
            company.Id,
            project,
            request.AssignedToEmployeeId,
            cancellationToken);
        if (assigneeError is not null)
        {
            return Result<TaskSummaryDto>.Failure(assigneeError);
        }

        task.UpdateDetails(
            request.Title,
            request.Description,
            request.Priority,
            request.DueDate,
            request.AssignedToEmployeeId,
            DateTimeOffset.UtcNow);

        await dbContext.SaveChangesAsync(cancellationToken);

        var dtos = await MapTasksAsync([task], cancellationToken);
        return Result<TaskSummaryDto>.Success(dtos[0]);
    }

    public async Task<Result<TaskSummaryDto>> TransitionStatusAsync(
        Guid id,
        TransitionTaskStatusRequest request,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var task = await dbContext.Tasks
            .SingleOrDefaultAsync(t => t.Id == id && t.CompanyId == company.Id, cancellationToken);

        if (task is null)
        {
            return Result<TaskSummaryDto>.NotFound("Task not found.");
        }

        var accessError = await EnsureProjectReadAccessAsync(company.Id, task.ProjectId, currentUserId, roles, cancellationToken);
        if (accessError is not null)
        {
            return Result<TaskSummaryDto>.Failure(accessError);
        }

        var canReview = roles.Any(r =>
            r is AppRoles.CompanyAdmin or AppRoles.ProjectManager or AppRoles.Supervisor);

        if (!canReview && request.Status is WorkTaskStatus.Completed or WorkTaskStatus.Rejected)
        {
            return Result<TaskSummaryDto>.Forbidden(
                "Only supervisors, project managers, or admins can approve or reject completed tasks.");
        }

        if (!canReview && task.AssignedToEmployeeId.HasValue)
        {
            var empId = await ResolveActiveEmployeeIdAsync(company.Id, currentUserId, cancellationToken);
            if (empId != task.AssignedToEmployeeId.Value)
            {
                return Result<TaskSummaryDto>.Forbidden(
                    "You can only update tasks assigned to you.");
            }
        }

        if (!task.TryTransitionStatus(request.Status, request.Reason, DateTimeOffset.UtcNow, out var error))
        {
            return Result<TaskSummaryDto>.Validation(error);
        }

        await dbContext.SaveChangesAsync(cancellationToken);

        var dtos = await MapTasksAsync([task], cancellationToken);
        return Result<TaskSummaryDto>.Success(dtos[0]);
    }

    public async Task<Result> DeleteAsync(
        Guid id,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var task = await dbContext.Tasks
            .SingleOrDefaultAsync(t => t.Id == id && t.CompanyId == company.Id, cancellationToken);

        if (task is null)
        {
            return Result.NotFound("Task not found.");
        }

        var project = await dbContext.Projects
            .AsNoTracking()
            .SingleAsync(p => p.Id == task.ProjectId, cancellationToken);

        var accessError = await EnsureProjectWriteAccessAsync(company.Id, project, currentUserId, roles, cancellationToken);
        if (accessError is not null)
        {
            return Result.Failure(accessError);
        }

        dbContext.Tasks.Remove(task);
        await dbContext.SaveChangesAsync(cancellationToken);

        logger.LogInformation("Task {TaskId} deleted by user {UserId}.", id, currentUserId);
        return Result.Success();
    }

    private async Task<Guid?> ResolveActiveEmployeeIdAsync(
        Guid companyId,
        Guid userId,
        CancellationToken cancellationToken)
    {
        return await dbContext.Employees
            .AsNoTracking()
            .Where(e => e.CompanyId == companyId && e.UserId == userId && e.EmploymentStatus != EmploymentStatus.Inactive)
            .Select(e => (Guid?)e.Id)
            .FirstOrDefaultAsync(cancellationToken);
    }

    private async Task<Guid[]> GetAuthorizedProjectIdsAsync(
        Guid companyId,
        Guid employeeId,
        CancellationToken cancellationToken)
    {
        var managedIds = await dbContext.Projects
            .AsNoTracking()
            .Where(p => p.CompanyId == companyId && p.ManagerEmployeeId == employeeId)
            .Select(p => p.Id)
            .ToArrayAsync(cancellationToken);

        var memberIds = await dbContext.ProjectMembers
            .AsNoTracking()
            .Where(pm => pm.EmployeeId == employeeId && pm.LeftAtUtc == null)
            .Select(pm => pm.ProjectId)
            .ToArrayAsync(cancellationToken);

        return managedIds.Concat(memberIds).Distinct().ToArray();
    }

    private async Task<AppError?> EnsureProjectReadAccessAsync(
        Guid companyId,
        Guid projectId,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken)
    {
        if (roles.Contains(AppRoles.CompanyAdmin, StringComparer.Ordinal))
        {
            return null;
        }

        var employeeId = await ResolveActiveEmployeeIdAsync(companyId, currentUserId, cancellationToken);
        if (!employeeId.HasValue)
        {
            return Result.Forbidden("Active employee profile is required to access project tasks.").Error!;
        }

        var authorizedIds = await GetAuthorizedProjectIdsAsync(companyId, employeeId.Value, cancellationToken);
        return authorizedIds.Contains(projectId)
            ? null
            : Result.Forbidden("You are not authorized to access tasks for this project.").Error!;
    }

    private async Task<AppError?> EnsureProjectWriteAccessAsync(
        Guid companyId,
        Project project,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken)
    {
        if (roles.Contains(AppRoles.CompanyAdmin, StringComparer.Ordinal))
        {
            return null;
        }

        var employeeId = await ResolveActiveEmployeeIdAsync(companyId, currentUserId, cancellationToken);
        if (!employeeId.HasValue)
        {
            return Result.Forbidden("Active employee profile is required to manage project tasks.").Error!;
        }

        if (project.ManagerEmployeeId == employeeId.Value)
        {
            return null;
        }

        var isMember = await dbContext.ProjectMembers
            .AsNoTracking()
            .AnyAsync(pm => pm.ProjectId == project.Id && pm.EmployeeId == employeeId.Value && pm.LeftAtUtc == null, cancellationToken);

        return isMember
            ? null
            : Result.Forbidden("You must manage or be an active member of the project to modify its tasks.").Error!;
    }

    private async Task<AppError?> ValidateProjectAssigneeAsync(
        Guid companyId,
        Project project,
        Guid? assignedToEmployeeId,
        CancellationToken cancellationToken)
    {
        if (!assignedToEmployeeId.HasValue)
        {
            return null;
        }

        var employeeExists = await dbContext.Employees
            .AsNoTracking()
            .AnyAsync(e => e.Id == assignedToEmployeeId.Value && e.CompanyId == companyId && e.EmploymentStatus != EmploymentStatus.Inactive, cancellationToken);

        if (!employeeExists)
        {
            return Result.Validation("Selected assignee must be an active employee in this company.").Error!;
        }

        var isManager = project.ManagerEmployeeId == assignedToEmployeeId.Value;
        var isMember = await dbContext.ProjectMembers
            .AsNoTracking()
            .AnyAsync(pm => pm.ProjectId == project.Id && pm.EmployeeId == assignedToEmployeeId.Value && pm.LeftAtUtc == null, cancellationToken);

        return isManager || isMember
            ? null
            : Result.Validation("Task assignee must be the project manager or an active project member.").Error!;
    }

    private async Task<IReadOnlyList<TaskSummaryDto>> MapTasksAsync(
        IReadOnlyList<WorkTask> rows,
        CancellationToken cancellationToken)
    {
        if (rows.Count == 0)
        {
            return [];
        }

        var projectIds = rows.Select(t => t.ProjectId).Distinct().ToArray();
        var employeeIds = rows
            .Where(t => t.AssignedToEmployeeId.HasValue)
            .Select(t => t.AssignedToEmployeeId!.Value)
            .Distinct()
            .ToArray();

        var projectsById = await dbContext.Projects
            .AsNoTracking()
            .Where(p => projectIds.Contains(p.Id))
            .ToDictionaryAsync(p => p.Id, p => new { p.ProjectCode, p.Name }, cancellationToken);

        var employeesById = employeeIds.Length == 0
            ? []
            : await dbContext.Employees
                .AsNoTracking()
                .Where(e => employeeIds.Contains(e.Id))
                .ToDictionaryAsync(e => e.Id, e => e.FullName, cancellationToken);

        var today = DateOnly.FromDateTime(DateTime.UtcNow);

        return rows.Select(t =>
        {
            projectsById.TryGetValue(t.ProjectId, out var proj);
            var assigneeName = t.AssignedToEmployeeId.HasValue && employeesById.TryGetValue(t.AssignedToEmployeeId.Value, out var name)
                ? name
                : null;
            var isOverdue = t.Status != WorkTaskStatus.Completed &&
                            t.DueDate.HasValue &&
                            t.DueDate.Value < today;

            return new TaskSummaryDto(
                t.Id,
                t.CompanyId,
                t.ProjectId,
                proj?.ProjectCode ?? string.Empty,
                proj?.Name ?? "Project",
                t.AssignedToEmployeeId,
                assigneeName,
                t.CreatedByUserId,
                t.Title,
                t.Description,
                t.Status,
                t.Priority,
                t.DueDate,
                isOverdue,
                t.RejectionReason,
                t.GetAllowedNextStatuses(),
                t.CreatedAtUtc,
                t.UpdatedAtUtc);
        }).ToArray();
    }
}

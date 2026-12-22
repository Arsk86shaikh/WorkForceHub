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

        if (query.WorkListId.HasValue)
        {
            baseQuery = baseQuery.Where(t => t.WorkListId == query.WorkListId.Value);
        }

        if (query.DepartmentId.HasValue)
        {
            var deptProjectIds = await dbContext.Projects
                .AsNoTracking()
                .Where(p => p.CompanyId == company.Id && p.DepartmentId == query.DepartmentId.Value)
                .Select(p => p.Id)
                .ToArrayAsync(cancellationToken);

            baseQuery = baseQuery.Where(t => deptProjectIds.Contains(t.ProjectId));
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

        if (request.WorkListId.HasValue)
        {
            var wlExists = await dbContext.WorkLists
                .AsNoTracking()
                .AnyAsync(w => w.Id == request.WorkListId.Value && w.ProjectId == project.Id && w.CompanyId == company.Id, cancellationToken);
            if (!wlExists)
            {
                return Result<TaskSummaryDto>.Validation("Selected work list does not belong to this project.");
            }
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
            DateTimeOffset.UtcNow,
            request.WorkListId);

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

        if (request.WorkListId.HasValue)
        {
            var wlExists = await dbContext.WorkLists
                .AsNoTracking()
                .AnyAsync(w => w.Id == request.WorkListId.Value && w.ProjectId == project.Id && w.CompanyId == company.Id, cancellationToken);
            if (!wlExists)
            {
                return Result<TaskSummaryDto>.Validation("Selected work list does not belong to this project.");
            }
        }

        task.UpdateDetails(
            request.Title,
            request.Description,
            request.Priority,
            request.DueDate,
            request.AssignedToEmployeeId,
            DateTimeOffset.UtcNow,
            request.WorkListId);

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

        var now = DateTimeOffset.UtcNow;
        if (!task.TryTransitionStatus(request.Status, request.Reason, now, out var error))
        {
            return Result<TaskSummaryDto>.Validation(error);
        }

        await dbContext.SaveChangesAsync(cancellationToken);

        // Auto-upgrade parent project status when task progress moves forward.
        if (request.Status is WorkTaskStatus.InProgress or WorkTaskStatus.InReview or WorkTaskStatus.Completed)
        {
            var project = await dbContext.Projects
                .SingleOrDefaultAsync(p => p.Id == task.ProjectId && p.CompanyId == company.Id, cancellationToken);

            if (project is not null)
            {
                var changed = false;
                if (project.Status == ProjectStatus.Planning)
                {
                    project.TransitionStatus(ProjectStatus.Active, now);
                    changed = true;
                    logger.LogInformation("Auto-upgraded Project {ProjectId} status Planning -> Active from task {TaskId}.", project.Id, task.Id);
                }

                if (project.Status == ProjectStatus.Active && request.Status == WorkTaskStatus.Completed)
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

                    var totalItems = milestones.Count + tasks.Count;
                    var completedItems = milestones.Count(s => s == MilestoneStatus.Completed) +
                                         tasks.Count(s => s == WorkTaskStatus.Completed);

                    if (totalItems > 0 && completedItems == totalItems)
                    {
                        project.TransitionStatus(ProjectStatus.Completed, now);
                        changed = true;
                        logger.LogInformation("Auto-upgraded Project {ProjectId} status Active -> Completed (100%).", project.Id);
                    }
                }

                if (changed)
                {
                    await dbContext.SaveChangesAsync(cancellationToken);
                }
            }
        }

        var dtos = await MapTasksAsync([task], cancellationToken);
        return Result<TaskSummaryDto>.Success(dtos[0]);
    }

    public async Task<Result<TaskSummaryDto>> VerifyAsync(
        Guid id,
        VerifyTaskRequest request,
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

        var isCreator = task.CreatedByUserId.HasValue && task.CreatedByUserId.Value == currentUserId;
        var isManager = roles.Any(r =>
            r is AppRoles.CompanyAdmin or AppRoles.ProjectManager or AppRoles.Supervisor);

        if (!isCreator && !isManager)
        {
            return Result<TaskSummaryDto>.Forbidden(
                "Only the task creator, supervisor, project manager, or admin can verify or approve this task.");
        }

        var now = DateTimeOffset.UtcNow;
        if (!task.TryVerify(currentUserId, request.Approved, request.Note, now, out var error))
        {
            return Result<TaskSummaryDto>.Validation(error);
        }

        await dbContext.SaveChangesAsync(cancellationToken);

        if (request.Approved)
        {
            var project = await dbContext.Projects
                .SingleOrDefaultAsync(p => p.Id == task.ProjectId && p.CompanyId == company.Id, cancellationToken);

            if (project is not null && project.Status is ProjectStatus.Planning or ProjectStatus.Active)
            {
                var changed = false;
                if (project.Status == ProjectStatus.Planning)
                {
                    project.TransitionStatus(ProjectStatus.Active, now);
                    changed = true;
                }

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

                var totalItems = milestones.Count + tasks.Count;
                var completedItems = milestones.Count(s => s == MilestoneStatus.Completed) +
                                     tasks.Count(s => s == WorkTaskStatus.Completed);

                if (project.Status == ProjectStatus.Active && totalItems > 0 && completedItems == totalItems)
                {
                    project.TransitionStatus(ProjectStatus.Completed, now);
                    changed = true;
                }

                if (changed)
                {
                    await dbContext.SaveChangesAsync(cancellationToken);
                }
            }
        }

        logger.LogInformation(
            "Task {TaskId} verification submitted by {UserId}: Approved={Approved}.",
            id, currentUserId, request.Approved);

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

    public async Task<IReadOnlyList<WorkListDto>> ListWorkListsAsync(
        Guid? projectId,
        Guid? departmentId,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var isAdmin = roles.Contains(AppRoles.CompanyAdmin, StringComparer.Ordinal);

        var query = dbContext.WorkLists
            .AsNoTracking()
            .Where(w => w.CompanyId == company.Id);

        if (!isAdmin)
        {
            var empId = await ResolveActiveEmployeeIdAsync(company.Id, currentUserId, cancellationToken);
            if (!empId.HasValue)
            {
                return [];
            }

            var authorizedProjectIds = await GetAuthorizedProjectIdsAsync(company.Id, empId.Value, cancellationToken);
            query = query.Where(w => authorizedProjectIds.Contains(w.ProjectId));
        }

        if (projectId.HasValue)
        {
            query = query.Where(w => w.ProjectId == projectId.Value);
        }

        if (departmentId.HasValue)
        {
            var deptProjectIds = await dbContext.Projects
                .AsNoTracking()
                .Where(p => p.CompanyId == company.Id && p.DepartmentId == departmentId.Value)
                .Select(p => p.Id)
                .ToArrayAsync(cancellationToken);

            query = query.Where(w => deptProjectIds.Contains(w.ProjectId));
        }

        var rows = await query
            .OrderByDescending(w => w.CreatedAtUtc)
            .ToArrayAsync(cancellationToken);

        return await MapWorkListsAsync(rows, cancellationToken);
    }

    public async Task<Result<WorkListDto>> CreateWorkListAsync(
        CreateWorkListRequest request,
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
            return Result<WorkListDto>.NotFound("Target project was not found.");
        }

        var accessError = await EnsureProjectWriteAccessAsync(company.Id, project, currentUserId, roles, cancellationToken);
        if (accessError is not null)
        {
            return Result<WorkListDto>.Failure(accessError);
        }

        var now = DateTimeOffset.UtcNow;
        var workList = WorkList.Create(
            company.Id,
            project.Id,
            request.Name,
            request.Description,
            currentUserId,
            now);

        dbContext.WorkLists.Add(workList);

        if (request.Tasks is { Count: > 0 })
        {
            foreach (var rawTitle in request.Tasks)
            {
                var trimmed = rawTitle?.Trim();
                if (string.IsNullOrWhiteSpace(trimmed))
                {
                    continue;
                }

                if (trimmed.Length > 200)
                {
                    trimmed = trimmed[..200];
                }

                dbContext.Tasks.Add(WorkTask.Create(
                    company.Id,
                    project.Id,
                    trimmed,
                    description: null,
                    PriorityLevel.Medium,
                    dueDate: null,
                    assignedToEmployeeId: null,
                    currentUserId,
                    now,
                    workList.Id));
            }
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        logger.LogInformation("WorkList {WorkListId} ({Name}) created on project {ProjectId}.", workList.Id, workList.Name, project.Id);

        var mapped = await MapWorkListsAsync([workList], cancellationToken);
        return Result<WorkListDto>.Success(mapped[0]);
    }

    public async Task<Result<WorkListDto>> UpdateWorkListAsync(
        Guid id,
        UpdateWorkListRequest request,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var workList = await dbContext.WorkLists
            .SingleOrDefaultAsync(w => w.Id == id && w.CompanyId == company.Id, cancellationToken);

        if (workList is null)
        {
            return Result<WorkListDto>.NotFound("Work list not found.");
        }

        var project = await dbContext.Projects
            .AsNoTracking()
            .SingleAsync(p => p.Id == workList.ProjectId, cancellationToken);

        var accessError = await EnsureProjectWriteAccessAsync(company.Id, project, currentUserId, roles, cancellationToken);
        if (accessError is not null)
        {
            return Result<WorkListDto>.Failure(accessError);
        }

        workList.UpdateDetails(request.Name, request.Description, DateTimeOffset.UtcNow);
        await dbContext.SaveChangesAsync(cancellationToken);

        var mapped = await MapWorkListsAsync([workList], cancellationToken);
        return Result<WorkListDto>.Success(mapped[0]);
    }

    public async Task<Result> DeleteWorkListAsync(
        Guid id,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var workList = await dbContext.WorkLists
            .SingleOrDefaultAsync(w => w.Id == id && w.CompanyId == company.Id, cancellationToken);

        if (workList is null)
        {
            return Result.NotFound("Work list not found.");
        }

        var project = await dbContext.Projects
            .AsNoTracking()
            .SingleAsync(p => p.Id == workList.ProjectId, cancellationToken);

        var accessError = await EnsureProjectWriteAccessAsync(company.Id, project, currentUserId, roles, cancellationToken);
        if (accessError is not null)
        {
            return Result.Failure(accessError);
        }

        dbContext.WorkLists.Remove(workList);
        await dbContext.SaveChangesAsync(cancellationToken);
        logger.LogInformation("WorkList {WorkListId} deleted by user {UserId}.", id, currentUserId);
        return Result.Success();
    }

    private async Task<IReadOnlyList<WorkListDto>> MapWorkListsAsync(
        IReadOnlyList<WorkList> rows,
        CancellationToken cancellationToken)
    {
        if (rows.Count == 0)
        {
            return [];
        }

        var workListIds = rows.Select(w => w.Id).ToArray();
        var projectIds = rows.Select(w => w.ProjectId).Distinct().ToArray();

        var projectsById = await dbContext.Projects
            .AsNoTracking()
            .Where(p => projectIds.Contains(p.Id))
            .ToDictionaryAsync(p => p.Id, p => new { p.ProjectCode, p.Name, p.DepartmentId }, cancellationToken);

        var deptIds = projectsById.Values
            .Where(p => p.DepartmentId.HasValue)
            .Select(p => p.DepartmentId!.Value)
            .Distinct()
            .ToArray();

        var departmentsById = deptIds.Length == 0
            ? new Dictionary<Guid, string>()
            : await dbContext.Departments
                .AsNoTracking()
                .Where(d => deptIds.Contains(d.Id))
                .ToDictionaryAsync(d => d.Id, d => d.Name, cancellationToken);

        var taskStats = await dbContext.Tasks
            .AsNoTracking()
            .Where(t => t.WorkListId.HasValue && workListIds.Contains(t.WorkListId.Value))
            .GroupBy(t => t.WorkListId!.Value)
            .Select(g => new
            {
                WorkListId = g.Key,
                Total = g.Count(),
                Completed = g.Count(t => t.Status == WorkTaskStatus.Completed)
            })
            .ToDictionaryAsync(x => x.WorkListId, cancellationToken);

        return rows.Select(w =>
        {
            projectsById.TryGetValue(w.ProjectId, out var proj);
            var deptName = proj?.DepartmentId.HasValue == true
                ? departmentsById.GetValueOrDefault(proj.DepartmentId.Value)
                : null;
            taskStats.TryGetValue(w.Id, out var stats);
            var total = stats?.Total ?? 0;
            var completed = stats?.Completed ?? 0;
            var progress = total > 0 ? (int)Math.Round(completed * 100.0 / total) : 0;

            return new WorkListDto(
                w.Id,
                w.CompanyId,
                w.ProjectId,
                proj?.ProjectCode ?? string.Empty,
                proj?.Name ?? "Project",
                deptName,
                w.Name,
                w.Description,
                total,
                completed,
                progress,
                w.CreatedAtUtc,
                w.UpdatedAtUtc);
        }).ToArray();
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
            .ToDictionaryAsync(p => p.Id, p => new { p.ProjectCode, p.Name, p.DepartmentId }, cancellationToken);

        var deptIds = projectsById.Values
            .Where(p => p.DepartmentId.HasValue)
            .Select(p => p.DepartmentId!.Value)
            .Distinct()
            .ToArray();

        var departmentsById = deptIds.Length == 0
            ? new Dictionary<Guid, string>()
            : await dbContext.Departments
                .AsNoTracking()
                .Where(d => deptIds.Contains(d.Id))
                .ToDictionaryAsync(d => d.Id, d => d.Name, cancellationToken);

        var workListIds = rows
            .Where(t => t.WorkListId.HasValue)
            .Select(t => t.WorkListId!.Value)
            .Distinct()
            .ToArray();

        var workListsById = workListIds.Length == 0
            ? new Dictionary<Guid, string>()
            : await dbContext.WorkLists
                .AsNoTracking()
                .Where(w => workListIds.Contains(w.Id))
                .ToDictionaryAsync(w => w.Id, w => w.Name, cancellationToken);

        var employeesById = employeeIds.Length == 0
            ? []
            : await dbContext.Employees
                .AsNoTracking()
                .Where(e => employeeIds.Contains(e.Id))
                .ToDictionaryAsync(e => e.Id, e => e.FullName, cancellationToken);

        var userIds = rows
            .SelectMany(t => new[] { t.CreatedByUserId, t.VerifiedByUserId })
            .Where(id => id.HasValue)
            .Select(id => id!.Value)
            .Distinct()
            .ToArray();

        var usersById = userIds.Length == 0
            ? new Dictionary<Guid, string>()
            : await dbContext.Users
                .AsNoTracking()
                .Where(u => userIds.Contains(u.Id))
                .ToDictionaryAsync(u => u.Id, u => u.FullName, cancellationToken);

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
                proj?.DepartmentId,
                proj?.DepartmentId.HasValue == true ? departmentsById.GetValueOrDefault(proj.DepartmentId.Value) : null,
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
                t.UpdatedAtUtc,
                t.WorkListId,
                t.WorkListId.HasValue ? workListsById.GetValueOrDefault(t.WorkListId.Value) : null,
                t.CreatedByUserId.HasValue ? usersById.GetValueOrDefault(t.CreatedByUserId.Value) : null,
                t.HoldReason,
                t.IsVerified,
                t.VerifiedByUserId,
                t.VerifiedByUserId.HasValue ? usersById.GetValueOrDefault(t.VerifiedByUserId.Value) : null,
                t.VerifiedAtUtc,
                t.VerificationNote);
        }).ToArray();
    }
}

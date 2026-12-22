using System.ComponentModel.DataAnnotations;
using WorkForceHub.Domain.Enums;

namespace WorkForceHub.Application.Features.Tasks;

public sealed record TaskSummaryDto(
    Guid Id,
    Guid CompanyId,
    Guid ProjectId,
    string ProjectCode,
    string ProjectName,
    Guid? DepartmentId,
    string? DepartmentName,
    Guid? AssignedToEmployeeId,
    string? AssignedToName,
    Guid? CreatedByUserId,
    string Title,
    string? Description,
    WorkTaskStatus Status,
    PriorityLevel Priority,
    DateOnly? DueDate,
    bool IsOverdue,
    string? RejectionReason,
    IReadOnlyList<WorkTaskStatus> AllowedNextStatuses,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc,
    Guid? WorkListId = null,
    string? WorkListName = null,
    string? CreatedByName = null,
    string? HoldReason = null,
    bool IsVerified = false,
    Guid? VerifiedByUserId = null,
    string? VerifiedByName = null,
    DateTimeOffset? VerifiedAtUtc = null,
    string? VerificationNote = null);

public sealed record WorkListDto(
    Guid Id,
    Guid CompanyId,
    Guid ProjectId,
    string ProjectCode,
    string ProjectName,
    string? DepartmentName,
    string Name,
    string? Description,
    int TaskCount,
    int CompletedTaskCount,
    int ProgressPercent,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc);

public sealed record CreateWorkListRequest
{
    [Required]
    public Guid ProjectId { get; init; }

    [Required]
    [StringLength(150, MinimumLength = 2)]
    public string Name { get; init; } = string.Empty;

    [StringLength(500)]
    public string? Description { get; init; }

    public IReadOnlyList<string>? Tasks { get; init; }
}

public sealed record UpdateWorkListRequest
{
    [Required]
    [StringLength(150, MinimumLength = 2)]
    public string Name { get; init; } = string.Empty;

    [StringLength(500)]
    public string? Description { get; init; }
}

public sealed record TaskQueryParams(
    int Page = 1,
    int PageSize = 50,
    Guid? ProjectId = null,
    Guid? DepartmentId = null,
    WorkTaskStatus? Status = null,
    PriorityLevel? Priority = null,
    string? Search = null,
    Guid? WorkListId = null);

public sealed record CreateTaskRequest
{
    [Required]
    public Guid ProjectId { get; init; }

    public Guid? WorkListId { get; init; }

    [Required]
    [StringLength(200, MinimumLength = 2)]
    public string Title { get; init; } = string.Empty;

    [StringLength(2000)]
    public string? Description { get; init; }

    public PriorityLevel Priority { get; init; } = PriorityLevel.Medium;

    public DateOnly? DueDate { get; init; }

    public Guid? AssignedToEmployeeId { get; init; }
}

public sealed record UpdateTaskRequest
{
    public Guid? WorkListId { get; init; }

    [Required]
    [StringLength(200, MinimumLength = 2)]
    public string Title { get; init; } = string.Empty;

    [StringLength(2000)]
    public string? Description { get; init; }

    public PriorityLevel Priority { get; init; } = PriorityLevel.Medium;

    public DateOnly? DueDate { get; init; }

    public Guid? AssignedToEmployeeId { get; init; }
}

public sealed record TransitionTaskStatusRequest
{
    [Required]
    public WorkTaskStatus Status { get; init; }

    [StringLength(500)]
    public string? Reason { get; init; }
}

public sealed record VerifyTaskRequest
{
    [Required]
    public bool Approved { get; init; }

    [StringLength(500)]
    public string? Note { get; init; }
}

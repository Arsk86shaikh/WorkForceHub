using System.ComponentModel.DataAnnotations;
using WorkForceHub.Domain.Enums;

namespace WorkForceHub.Application.Features.Tasks;

public sealed record TaskSummaryDto(
    Guid Id,
    Guid CompanyId,
    Guid ProjectId,
    string ProjectCode,
    string ProjectName,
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
    DateTimeOffset UpdatedAtUtc);

public sealed record TaskQueryParams(
    int Page = 1,
    int PageSize = 50,
    Guid? ProjectId = null,
    WorkTaskStatus? Status = null,
    PriorityLevel? Priority = null,
    string? Search = null);

public sealed record CreateTaskRequest
{
    [Required]
    public Guid ProjectId { get; init; }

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

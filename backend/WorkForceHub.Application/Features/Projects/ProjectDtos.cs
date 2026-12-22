using System.ComponentModel.DataAnnotations;
using WorkForceHub.Domain.Enums;

namespace WorkForceHub.Application.Features.Projects;

public sealed record ProjectSummaryDto(
    Guid Id,
    Guid CompanyId,
    string ProjectCode,
    string Name,
    string? Description,
    string? Location,
    Guid? ClientId,
    string? ClientName,
    Guid? DepartmentId,
    string? DepartmentName,
    Guid? ManagerEmployeeId,
    string? ManagerName,
    DateOnly? StartDate,
    DateOnly? EndDate,
    ProjectStatus Status,
    PriorityLevel Priority,
    decimal? Budget,
    IReadOnlyList<ProjectStatus> AllowedNextStatuses,
    int ProgressPercent,
    int ActiveMemberCount,
    int MilestoneCount,
    int CompletedMilestoneCount,
    DateTimeOffset UpdatedAtUtc,
    int TaskCount = 0,
    int CompletedTaskCount = 0);

public sealed record ProjectMemberDto(
    Guid Id,
    Guid ProjectId,
    Guid EmployeeId,
    string EmployeeCode,
    string EmployeeName,
    string Designation,
    ProjectMemberRole ProjectRole,
    DateTimeOffset JoinedAtUtc,
    DateTimeOffset? LeftAtUtc,
    bool IsActive);

public sealed record MilestoneDto(
    Guid Id,
    Guid ProjectId,
    string Name,
    string? Description,
    DateOnly? DueDate,
    MilestoneStatus Status,
    DateTimeOffset? CompletedAtUtc,
    bool ClientApproved,
    string? ClientFeedback,
    DateTimeOffset? ClientReviewedAtUtc,
    DateTimeOffset UpdatedAtUtc);

public sealed record ProjectDetailDto(
    ProjectSummaryDto Summary,
    IReadOnlyList<ProjectMemberDto> Members,
    IReadOnlyList<MilestoneDto> Milestones);

public sealed record ProjectQueryParams(
    int Page = 1,
    int PageSize = 20,
    string? Search = null,
    ProjectStatus? Status = null,
    PriorityLevel? Priority = null,
    Guid? ClientId = null,
    Guid? DepartmentId = null,
    string? SortBy = "updatedAtUtc",
    string? SortDir = "desc");

public sealed record CreateProjectRequest
{
    [Required]
    [StringLength(30, MinimumLength = 2)]
    public string ProjectCode { get; init; } = string.Empty;

    [Required]
    [StringLength(150, MinimumLength = 2)]
    public string Name { get; init; } = string.Empty;

    [StringLength(1000)]
    public string? Description { get; init; }

    [StringLength(150)]
    public string? Location { get; init; }

    public Guid? ClientId { get; init; }
    public Guid? DepartmentId { get; init; }
    public Guid? ManagerEmployeeId { get; init; }
    public DateOnly? StartDate { get; init; }
    public DateOnly? EndDate { get; init; }
    public PriorityLevel Priority { get; init; } = PriorityLevel.Medium;

    [Range(0, 10000000000)]
    public decimal Budget { get; init; }
}

public sealed record UpdateProjectRequest
{
    [Required]
    [StringLength(30, MinimumLength = 2)]
    public string ProjectCode { get; init; } = string.Empty;

    [Required]
    [StringLength(150, MinimumLength = 2)]
    public string Name { get; init; } = string.Empty;

    [StringLength(1000)]
    public string? Description { get; init; }

    [StringLength(150)]
    public string? Location { get; init; }

    public Guid? ClientId { get; init; }
    public Guid? DepartmentId { get; init; }
    public Guid? ManagerEmployeeId { get; init; }
    public DateOnly? StartDate { get; init; }
    public DateOnly? EndDate { get; init; }
    public PriorityLevel Priority { get; init; } = PriorityLevel.Medium;

    [Range(0, 10000000000)]
    public decimal Budget { get; init; }
}

public sealed record TransitionProjectStatusRequest
{
    [Required]
    public ProjectStatus Status { get; init; }
}

public sealed record AddProjectMemberRequest
{
    [Required]
    public Guid EmployeeId { get; init; }

    public ProjectMemberRole ProjectRole { get; init; } = ProjectMemberRole.Member;
}

public sealed record CreateMilestoneRequest
{
    [Required]
    [StringLength(150, MinimumLength = 2)]
    public string Name { get; init; } = string.Empty;

    [StringLength(500)]
    public string? Description { get; init; }

    public DateOnly? DueDate { get; init; }
}

public sealed record UpdateMilestoneRequest
{
    [Required]
    [StringLength(150, MinimumLength = 2)]
    public string Name { get; init; } = string.Empty;

    [StringLength(500)]
    public string? Description { get; init; }

    public DateOnly? DueDate { get; init; }

    [Required]
    public MilestoneStatus Status { get; init; }
}

public sealed record ClientMilestoneReviewRequest
{
    [Required]
    public bool Approved { get; init; }

    [StringLength(400)]
    public string? Feedback { get; init; }
}

using System.ComponentModel.DataAnnotations;
using WorkForceHub.Domain.Enums;

namespace WorkForceHub.Application.Features.Teams;

public sealed record TeamMemberDto(
    Guid Id,
    Guid TeamId,
    Guid EmployeeId,
    string EmployeeCode,
    string EmployeeName,
    string Designation,
    AvailabilityStatus Availability,
    string RoleInTeam,
    DateOnly StartDate,
    DateOnly? EndDate,
    bool IsActive);

public sealed record TeamDto(
    Guid Id,
    Guid CompanyId,
    string Name,
    Guid? DepartmentId,
    string? DepartmentName,
    Guid? TeamLeadEmployeeId,
    string? TeamLeadName,
    string? Description,
    bool IsActive,
    int ActiveMemberCount,
    IReadOnlyList<TeamMemberDto> Members,
    DateTimeOffset UpdatedAtUtc);

public sealed record TeamMemberAssignmentResultDto(
    TeamMemberDto Member,
    string? WorkloadWarning);

public sealed record CreateTeamRequest
{
    [Required]
    [StringLength(120, MinimumLength = 2)]
    public string Name { get; init; } = string.Empty;

    public Guid? DepartmentId { get; init; }
    public Guid? TeamLeadEmployeeId { get; init; }

    [StringLength(300)]
    public string? Description { get; init; }
}

public sealed record UpdateTeamRequest
{
    [Required]
    [StringLength(120, MinimumLength = 2)]
    public string Name { get; init; } = string.Empty;

    public Guid? DepartmentId { get; init; }
    public Guid? TeamLeadEmployeeId { get; init; }

    [StringLength(300)]
    public string? Description { get; init; }

    public bool IsActive { get; init; } = true;
}

public sealed record AddTeamMemberRequest
{
    [Required]
    public Guid EmployeeId { get; init; }

    [StringLength(60)]
    public string? RoleInTeam { get; init; } = "Member";

    [Required]
    public DateOnly StartDate { get; init; }

    public DateOnly? EndDate { get; init; }
}

public sealed record EndTeamMemberRequest
{
    [Required]
    public DateOnly EndDate { get; init; }
}

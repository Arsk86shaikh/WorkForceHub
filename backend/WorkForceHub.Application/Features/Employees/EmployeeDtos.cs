using System.ComponentModel.DataAnnotations;
using WorkForceHub.Domain.Enums;

namespace WorkForceHub.Application.Features.Employees;

public sealed record EmployeeDto(
    Guid Id,
    Guid CompanyId,
    Guid? UserId,
    string? UserRole,
    string EmployeeCode,
    string FullName,
    string Email,
    string? Phone,
    Guid? DepartmentId,
    string? DepartmentName,
    Guid? ManagerEmployeeId,
    string? ManagerName,
    string Designation,
    string? WorkLocation,
    IReadOnlyList<string> Skills,
    EmploymentStatus EmploymentStatus,
    AvailabilityStatus Availability,
    int ActiveTeamCount,
    DateTimeOffset HiredAtUtc,
    DateTimeOffset? DeactivatedAtUtc,
    DateTimeOffset UpdatedAtUtc);

public sealed record EmployeeQueryParams(
    int Page = 1,
    int PageSize = 20,
    string? Search = null,
    Guid? DepartmentId = null,
    EmploymentStatus? EmploymentStatus = null,
    AvailabilityStatus? Availability = null,
    string? SortBy = "fullName",
    string? SortDir = "asc");

public sealed record CreateEmployeeRequest
{
    [Required]
    [StringLength(30, MinimumLength = 2)]
    public string EmployeeCode { get; init; } = string.Empty;

    [Required]
    [StringLength(150, MinimumLength = 2)]
    public string FullName { get; init; } = string.Empty;

    [Required]
    [EmailAddress]
    [StringLength(256)]
    public string Email { get; init; } = string.Empty;

    [StringLength(40)]
    public string? Phone { get; init; }

    public Guid? DepartmentId { get; init; }
    public Guid? ManagerEmployeeId { get; init; }
    public Guid? UserId { get; init; }

    [Required]
    [StringLength(100, MinimumLength = 2)]
    public string Designation { get; init; } = string.Empty;

    [StringLength(120)]
    public string? WorkLocation { get; init; }

    public IReadOnlyList<string> Skills { get; init; } = [];
    public AvailabilityStatus Availability { get; init; } = AvailabilityStatus.Available;
}

public sealed record UpdateEmployeeRequest
{
    [Required]
    [StringLength(30, MinimumLength = 2)]
    public string EmployeeCode { get; init; } = string.Empty;

    [Required]
    [StringLength(150, MinimumLength = 2)]
    public string FullName { get; init; } = string.Empty;

    [Required]
    [EmailAddress]
    [StringLength(256)]
    public string Email { get; init; } = string.Empty;

    [StringLength(40)]
    public string? Phone { get; init; }

    public Guid? DepartmentId { get; init; }
    public Guid? ManagerEmployeeId { get; init; }
    public Guid? UserId { get; init; }

    [Required]
    [StringLength(100, MinimumLength = 2)]
    public string Designation { get; init; } = string.Empty;

    [StringLength(120)]
    public string? WorkLocation { get; init; }

    public IReadOnlyList<string> Skills { get; init; } = [];
    public AvailabilityStatus Availability { get; init; } = AvailabilityStatus.Available;
}

public sealed record UpdateEmployeeStatusRequest
{
    [Required]
    public bool IsActive { get; init; }

    public AvailabilityStatus Availability { get; init; } = AvailabilityStatus.Available;
}

public sealed record AdminNodeDto(
    Guid UserId,
    string FullName,
    string Email);

public sealed record SupervisorTeamSummaryDto(
    Guid TeamId,
    string TeamName,
    int ActiveMemberCount);

public sealed record SupervisorSummaryDto(
    Guid EmployeeId,
    string EmployeeCode,
    string FullName,
    string Designation,
    string? UserRole,
    Guid? ReportingManagerEmployeeId,
    string? ReportingManagerName,
    int DirectReportsCount,
    int TeamMembersCount,
    int TotalEmployeesUnderSupervisor,
    IReadOnlyList<SupervisorTeamSummaryDto> TeamsLed,
    IReadOnlyList<EmployeeBriefDto> EmployeesUnderSupervisor);

public sealed record EmployeeBriefDto(
    Guid Id,
    string EmployeeCode,
    string FullName,
    string Designation,
    string? UserRole,
    Guid? ManagerEmployeeId,
    string? ManagerName,
    AvailabilityStatus Availability,
    int ActiveTeamCount);

public sealed record DepartmentHierarchyDto(
    Guid? DepartmentId,
    string DepartmentCode,
    string DepartmentName,
    int TotalEmployees,
    int ProjectManagerCount,
    int SupervisorCount,
    int TeamCount,
    IReadOnlyList<SupervisorSummaryDto> Supervisors,
    IReadOnlyList<EmployeeBriefDto> Employees);

public sealed record OrganizationHierarchyDto(
    IReadOnlyList<AdminNodeDto> Admins,
    int TotalActiveEmployees,
    int TotalProjectManagers,
    int TotalSupervisors,
    int UnassignedDepartmentEmployees,
    IReadOnlyList<DepartmentHierarchyDto> Departments);

public sealed record SyncAccountsResultDto(
    int CreatedCount,
    IReadOnlyList<EmployeeDto> CreatedEmployees);

using System.ComponentModel.DataAnnotations;

namespace WorkForceHub.Application.Features.Departments;

public sealed record DepartmentDto(
    Guid Id,
    Guid CompanyId,
    string Code,
    string Name,
    string? Description,
    bool IsActive,
    int ActiveEmployeeCount,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc);

public sealed record CreateDepartmentRequest
{
    [Required]
    [StringLength(30, MinimumLength = 2)]
    public string Code { get; init; } = string.Empty;

    [Required]
    [StringLength(120, MinimumLength = 2)]
    public string Name { get; init; } = string.Empty;

    [StringLength(300)]
    public string? Description { get; init; }
}

public sealed record UpdateDepartmentRequest
{
    [Required]
    [StringLength(30, MinimumLength = 2)]
    public string Code { get; init; } = string.Empty;

    [Required]
    [StringLength(120, MinimumLength = 2)]
    public string Name { get; init; } = string.Empty;

    [StringLength(300)]
    public string? Description { get; init; }
}

public sealed record UpdateDepartmentStatusRequest
{
    [Required]
    public bool IsActive { get; init; }
}

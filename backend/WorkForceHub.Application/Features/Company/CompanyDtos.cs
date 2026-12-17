using System.ComponentModel.DataAnnotations;

namespace WorkForceHub.Application.Features.Company;

public sealed record CompanyProfileDto(
    Guid Id,
    string Name,
    string? RegistrationDetails,
    string Timezone,
    string Currency,
    string? PrimaryLocation,
    string? ContactEmail,
    DateTimeOffset UpdatedAtUtc);

public sealed record UpdateCompanyProfileRequest
{
    [Required]
    [StringLength(150, MinimumLength = 2)]
    public string Name { get; init; } = string.Empty;

    [StringLength(80)]
    public string? RegistrationDetails { get; init; }

    [Required]
    [StringLength(64, MinimumLength = 2)]
    public string Timezone { get; init; } = "Asia/Kolkata";

    [Required]
    [StringLength(10, MinimumLength = 3)]
    public string Currency { get; init; } = "USD";

    [StringLength(150)]
    public string? PrimaryLocation { get; init; }

    [EmailAddress]
    [StringLength(256)]
    public string? ContactEmail { get; init; }
}

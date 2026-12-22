using System.ComponentModel.DataAnnotations;

namespace WorkForceHub.Application.Features.Auth;

public sealed record SetupStatusDto(bool RequiresInitialAdmin);

public sealed record BootstrapAdminRequest
{
    [Required]
    [StringLength(150, MinimumLength = 2)]
    public string FullName { get; init; } = string.Empty;

    [Required]
    [EmailAddress]
    [StringLength(256)]
    public string Email { get; init; } = string.Empty;

    [Required]
    [StringLength(128, MinimumLength = 10)]
    public string Password { get; init; } = string.Empty;
}

public sealed record RegisterRequest
{
    [Required]
    [StringLength(150, MinimumLength = 2)]
    public string FullName { get; init; } = string.Empty;

    [Required]
    [EmailAddress]
    [StringLength(256)]
    public string Email { get; init; } = string.Empty;

    [Required]
    [StringLength(128, MinimumLength = 10)]
    public string Password { get; init; } = string.Empty;

    [Required]
    [StringLength(50)]
    public string Role { get; init; } = string.Empty;

    [StringLength(150)]
    public string? CompanyName { get; init; }
}

public sealed record LoginRequest
{
    [Required]
    [EmailAddress]
    [StringLength(256)]
    public string Email { get; init; } = string.Empty;

    [Required]
    [StringLength(128, MinimumLength = 1)]
    public string Password { get; init; } = string.Empty;

    [StringLength(50)]
    public string? Role { get; init; }
}

public sealed record RefreshTokenRequest
{
    public string? RefreshToken { get; init; }
}

public sealed record LogoutRequest
{
    public string? RefreshToken { get; init; }
}

public sealed record CreateUserRequest
{
    [Required]
    [StringLength(150, MinimumLength = 2)]
    public string FullName { get; init; } = string.Empty;

    [Required]
    [EmailAddress]
    [StringLength(256)]
    public string Email { get; init; } = string.Empty;

    [Required]
    [StringLength(128, MinimumLength = 10)]
    public string Password { get; init; } = string.Empty;

    [Required]
    [StringLength(50)]
    public string Role { get; init; } = string.Empty;

    public Guid? DepartmentId { get; init; }
}

public sealed record UpdateUserStatusRequest
{
    public bool IsActive { get; init; }
}

public sealed record UpdateUserDepartmentRequest
{
    public Guid? DepartmentId { get; init; }
}

public sealed record ChangePasswordRequest
{
    [Required]
    public string CurrentPassword { get; init; } = string.Empty;

    [Required]
    [StringLength(128, MinimumLength = 10)]
    public string NewPassword { get; init; } = string.Empty;
}

public sealed record UserProfileDto(
    Guid Id,
    string FullName,
    string Email,
    IReadOnlyList<string> Roles,
    bool IsActive,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset? LastLoginAtUtc,
    Guid? DepartmentId = null,
    string? DepartmentName = null);

public sealed record RegisterResultDto(
    UserProfileDto User,
    string? CompanyName,
    string Message);

public sealed record AuthSessionDto(
    string AccessToken,
    DateTimeOffset AccessTokenExpiresAtUtc,
    string RefreshToken,
    DateTimeOffset RefreshTokenExpiresAtUtc,
    UserProfileDto User);

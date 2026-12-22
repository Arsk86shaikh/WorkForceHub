using WorkForceHub.Application.Common;

namespace WorkForceHub.Application.Features.Auth;

/// <summary>
/// Authentication, session rotation, and admin user-management use cases.
/// </summary>
public interface IAuthService
{
    Task<SetupStatusDto> GetSetupStatusAsync(CancellationToken cancellationToken);

    Task<Result<AuthSessionDto>> BootstrapAdminAsync(
        BootstrapAdminRequest request,
        string? ipAddress,
        CancellationToken cancellationToken);

    Task<Result<RegisterResultDto>> RegisterAsync(
        RegisterRequest request,
        CancellationToken cancellationToken);

    Task<Result<AuthSessionDto>> LoginAsync(
        LoginRequest request,
        string? ipAddress,
        CancellationToken cancellationToken);

    Task<Result<AuthSessionDto>> RefreshAsync(
        string? refreshToken,
        string? ipAddress,
        CancellationToken cancellationToken);

    Task LogoutAsync(
        Guid? userId,
        string? refreshToken,
        CancellationToken cancellationToken);

    Task<Result<UserProfileDto>> GetCurrentUserAsync(
        Guid userId,
        CancellationToken cancellationToken);

    Task<Result<UserProfileDto>> CreateUserAsync(
        CreateUserRequest request,
        CancellationToken cancellationToken);

    Task<PagedResult<UserProfileDto>> ListUsersAsync(
        int page,
        int pageSize,
        CancellationToken cancellationToken);

    Task<Result<UserProfileDto>> UpdateUserStatusAsync(
        Guid targetUserId,
        Guid actingAdminUserId,
        UpdateUserStatusRequest request,
        CancellationToken cancellationToken);

    Task<Result<UserProfileDto>> UpdateUserDepartmentAsync(
        Guid targetUserId,
        UpdateUserDepartmentRequest request,
        CancellationToken cancellationToken);

    Task<Result> ChangePasswordAsync(
        Guid userId,
        ChangePasswordRequest request,
        CancellationToken cancellationToken);
}

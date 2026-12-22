using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using WorkForceHub.API.Extensions;
using WorkForceHub.Application.Common;
using WorkForceHub.Application.Features.Auth;
using WorkForceHub.Domain.Enums;
using WorkForceHub.Infrastructure.Persistence;

namespace WorkForceHub.API.Controllers;

/// <summary>
/// Strong authentication, session rotation, and administrator user-provisioning endpoints.
/// </summary>
[ApiController]
[Route("api/v1/auth")]
public sealed class AuthController(
    IAuthService authService,
    IConfiguration configuration,
    DatabaseRuntimeOptions runtimeOptions) : ApiControllerBase
{
    public const string RefreshCookieName = "wfh_refresh_token";

    [HttpGet("setup-status")]
    [AllowAnonymous]
    [ProducesResponseType<SetupStatusDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable)]
    public async Task<ActionResult<SetupStatusDto>> GetSetupStatus(CancellationToken cancellationToken)
    {
        if (IsDatabaseUnconfigured())
        {
            return DatabaseNotConfiguredProblem();
        }

        return Ok(await authService.GetSetupStatusAsync(cancellationToken));
    }

    [HttpPost("bootstrap-admin")]
    [AllowAnonymous]
    [EnableRateLimiting(ServiceCollectionExtensions.AuthRateLimitPolicy)]
    [ProducesResponseType<AuthSessionDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable)]
    public async Task<ActionResult<AuthSessionDto>> BootstrapAdmin(
        [FromBody] BootstrapAdminRequest request,
        CancellationToken cancellationToken)
    {
        if (IsDatabaseUnconfigured())
        {
            return DatabaseNotConfiguredProblem();
        }

        var result = await authService.BootstrapAdminAsync(
            request,
            GetClientIpAddress(),
            cancellationToken);

        if (result.IsSuccess && result.Value is not null)
        {
            AppendRefreshCookie(result.Value.RefreshToken, result.Value.RefreshTokenExpiresAtUtc);
        }

        return ToActionResult(result, StatusCodes.Status201Created);
    }

    [HttpPost("register")]
    [AllowAnonymous]
    [EnableRateLimiting(ServiceCollectionExtensions.AuthRateLimitPolicy)]
    [ProducesResponseType<RegisterResultDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable)]
    public async Task<ActionResult<RegisterResultDto>> Register(
        [FromBody] RegisterRequest request,
        CancellationToken cancellationToken)
    {
        if (IsDatabaseUnconfigured())
        {
            return DatabaseNotConfiguredProblem();
        }

        var result = await authService.RegisterAsync(request, cancellationToken);
        return ToActionResult(result, StatusCodes.Status201Created);
    }

    [HttpPost("login")]
    [AllowAnonymous]
    [EnableRateLimiting(ServiceCollectionExtensions.AuthRateLimitPolicy)]
    [ProducesResponseType<AuthSessionDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status429TooManyRequests)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable)]
    public async Task<ActionResult<AuthSessionDto>> Login(
        [FromBody] LoginRequest request,
        CancellationToken cancellationToken)
    {
        if (IsDatabaseUnconfigured())
        {
            return DatabaseNotConfiguredProblem();
        }

        var result = await authService.LoginAsync(
            request,
            GetClientIpAddress(),
            cancellationToken);

        if (result.IsSuccess && result.Value is not null)
        {
            AppendRefreshCookie(result.Value.RefreshToken, result.Value.RefreshTokenExpiresAtUtc);
        }

        return ToActionResult(result);
    }

    [HttpPost("refresh")]
    [AllowAnonymous]
    [EnableRateLimiting(ServiceCollectionExtensions.AuthRateLimitPolicy)]
    [ProducesResponseType<AuthSessionDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable)]
    public async Task<ActionResult<AuthSessionDto>> Refresh(
        [FromBody] RefreshTokenRequest? request,
        CancellationToken cancellationToken)
    {
        if (IsDatabaseUnconfigured())
        {
            return DatabaseNotConfiguredProblem();
        }

        var rawToken = !string.IsNullOrWhiteSpace(request?.RefreshToken)
            ? request.RefreshToken
            : Request.Cookies[RefreshCookieName];

        var result = await authService.RefreshAsync(
            rawToken,
            GetClientIpAddress(),
            cancellationToken);

        if (result.IsSuccess && result.Value is not null)
        {
            AppendRefreshCookie(result.Value.RefreshToken, result.Value.RefreshTokenExpiresAtUtc);
        }
        else
        {
            ClearRefreshCookie();
        }

        return ToActionResult(result);
    }

    [HttpPost("logout")]
    [AllowAnonymous]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Logout(
        [FromBody] LogoutRequest? request,
        CancellationToken cancellationToken)
    {
        var rawToken = !string.IsNullOrWhiteSpace(request?.RefreshToken)
            ? request.RefreshToken
            : Request.Cookies[RefreshCookieName];

        await authService.LogoutAsync(GetCurrentUserId(), rawToken, cancellationToken);
        ClearRefreshCookie();
        return NoContent();
    }

    [HttpGet("me")]
    [Authorize]
    [ProducesResponseType<UserProfileDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<UserProfileDto>> GetCurrentUser(CancellationToken cancellationToken)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue)
        {
            return Unauthorized();
        }

        return ToActionResult(await authService.GetCurrentUserAsync(userId.Value, cancellationToken));
    }

    [HttpPost("change-password")]
    [Authorize]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> ChangePassword(
        [FromBody] ChangePasswordRequest request,
        CancellationToken cancellationToken)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue)
        {
            return Unauthorized();
        }

        var result = await authService.ChangePasswordAsync(userId.Value, request, cancellationToken);
        if (result.IsFailure)
        {
            return ToProblemResult(result);
        }

        ClearRefreshCookie();
        return NoContent();
    }

    [HttpGet("users")]
    [Authorize(Roles = AppRoles.CompanyAdmin)]
    [ProducesResponseType<PagedResult<UserProfileDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<PagedResult<UserProfileDto>>> ListUsers(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        return Ok(await authService.ListUsersAsync(page, pageSize, cancellationToken));
    }

    [HttpPost("users")]
    [Authorize(Roles = AppRoles.CompanyAdmin)]
    [ProducesResponseType<UserProfileDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<UserProfileDto>> CreateUser(
        [FromBody] CreateUserRequest request,
        CancellationToken cancellationToken)
    {
        var result = await authService.CreateUserAsync(request, cancellationToken);
        return ToActionResult(result, StatusCodes.Status201Created);
    }

    [HttpPatch("users/{id:guid}/status")]
    [Authorize(Roles = AppRoles.CompanyAdmin)]
    [ProducesResponseType<UserProfileDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<UserProfileDto>> UpdateUserStatus(
        Guid id,
        [FromBody] UpdateUserStatusRequest request,
        CancellationToken cancellationToken)
    {
        var adminId = GetCurrentUserId();
        if (!adminId.HasValue)
        {
            return Unauthorized();
        }

        var result = await authService.UpdateUserStatusAsync(id, adminId.Value, request, cancellationToken);
        return ToActionResult(result);
    }

    [HttpPatch("users/{id:guid}/department")]
    [Authorize(Roles = AppRoles.CompanyAdmin)]
    [ProducesResponseType<UserProfileDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<UserProfileDto>> UpdateUserDepartment(
        Guid id,
        [FromBody] UpdateUserDepartmentRequest request,
        CancellationToken cancellationToken)
    {
        var result = await authService.UpdateUserDepartmentAsync(id, request, cancellationToken);
        return ToActionResult(result);
    }

    private bool IsDatabaseUnconfigured() =>
        !runtimeOptions.UseLocalFallback &&
        !DatabaseRuntimeOptions.IsPostgresConfigured(configuration.GetConnectionString("DefaultConnection"));

    private ObjectResult DatabaseNotConfiguredProblem() =>
        Problem(
            statusCode: StatusCodes.Status503ServiceUnavailable,
            title: "Supabase database not configured.",
            detail: "Configure ConnectionStrings:DefaultConnection via dotnet user-secrets and restart the API.");

    private void AppendRefreshCookie(string refreshToken, DateTimeOffset expiresAtUtc)
    {
        Response.Cookies.Append(RefreshCookieName, refreshToken, new CookieOptions
        {
            HttpOnly = true,
            IsEssential = true,
            SameSite = SameSiteMode.Lax,
            Secure = Request.IsHttps,
            Expires = expiresAtUtc,
            Path = "/api/v1/auth"
        });
    }

    private void ClearRefreshCookie()
    {
        Response.Cookies.Delete(RefreshCookieName, new CookieOptions
        {
            HttpOnly = true,
            SameSite = SameSiteMode.Lax,
            Secure = Request.IsHttps,
            Path = "/api/v1/auth"
        });
    }
}

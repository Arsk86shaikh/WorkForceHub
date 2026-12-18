using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using WorkForceHub.Application.DTOs;
using WorkForceHub.Application.Interfaces;
using WorkForceHub.Infrastructure.Persistence;

namespace WorkForceHub.API.Controllers;

/// <summary>
/// Exposes non-sensitive service liveness and database readiness endpoints.
/// </summary>
[ApiController]
[AllowAnonymous]
public sealed class HealthController(
    IDatabaseHealthChecker databaseHealthChecker,
    DatabaseRuntimeOptions runtimeOptions) : ControllerBase
{
    [HttpGet("/health")]
    [ProducesResponseType<HealthStatusDto>(StatusCodes.Status200OK)]
    public async Task<ActionResult<HealthStatusDto>> GetHealth(CancellationToken cancellationToken)
    {
        return Ok(await BuildStatusAsync(cancellationToken));
    }

    [HttpGet("/api/health")]
    [ProducesResponseType<HealthStatusDto>(StatusCodes.Status200OK)]
    public async Task<ActionResult<HealthStatusDto>> GetApiHealth(CancellationToken cancellationToken)
    {
        return Ok(await BuildStatusAsync(cancellationToken));
    }

    [HttpGet("/health/ready")]
    [ProducesResponseType<HealthStatusDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable)]
    public async Task<IActionResult> GetReadiness(CancellationToken cancellationToken)
    {
        var state = await databaseHealthChecker.CheckAsync(cancellationToken);
        if (state == DatabaseHealthState.Connected)
        {
            return Ok(ToDto(state));
        }

        return Problem(
            statusCode: StatusCodes.Status503ServiceUnavailable,
            title: "Service not ready.",
            detail: state == DatabaseHealthState.NotConfigured
                ? "Database connection is not configured."
                : "Database dependency is unreachable.");
    }

    private async Task<HealthStatusDto> BuildStatusAsync(CancellationToken cancellationToken)
    {
        var state = await databaseHealthChecker.CheckAsync(cancellationToken);
        return ToDto(state);
    }

    private HealthStatusDto ToDto(DatabaseHealthState state)
    {
        var databaseStatus = state switch
        {
            DatabaseHealthState.Connected => "connected",
            DatabaseHealthState.NotConfigured => "not_configured",
            _ => "unreachable"
        };

        var overallStatus = state == DatabaseHealthState.Connected ? "ok" : "degraded";
        var storage = runtimeOptions.UseLocalFallback
            ? "in_memory"
            : state == DatabaseHealthState.Connected
                ? "postgres"
                : "unavailable";
        return new HealthStatusDto(overallStatus, databaseStatus, DateTimeOffset.UtcNow, storage);
    }
}

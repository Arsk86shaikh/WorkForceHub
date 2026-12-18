namespace WorkForceHub.Application.DTOs;

/// <summary>
/// Safe health check response payload without configuration or secret details.
/// </summary>
public sealed record HealthStatusDto(
    string Status,
    string Database,
    DateTimeOffset TimestampUtc,
    string Storage = "postgres");

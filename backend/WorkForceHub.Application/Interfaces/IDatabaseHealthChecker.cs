namespace WorkForceHub.Application.Interfaces;

/// <summary>
/// Represents the connectivity status of the primary database without exposing credentials.
/// </summary>
public enum DatabaseHealthState
{
    NotConfigured = 0,
    Connected = 1,
    Unreachable = 2
}

/// <summary>
/// Verifies connectivity to the application database.
/// </summary>
public interface IDatabaseHealthChecker
{
    /// <summary>
    /// Probes the database connection asynchronously.
    /// </summary>
    Task<DatabaseHealthState> CheckAsync(CancellationToken cancellationToken);
}

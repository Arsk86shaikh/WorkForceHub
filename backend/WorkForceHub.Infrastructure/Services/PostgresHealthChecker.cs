using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Npgsql;
using WorkForceHub.Application.Interfaces;
using WorkForceHub.Infrastructure.Persistence;

namespace WorkForceHub.Infrastructure.Services;

/// <summary>
/// Performs a lightweight PostgreSQL connectivity probe without leaking connection details.
/// </summary>
public sealed class PostgresHealthChecker(
    IConfiguration configuration,
    DatabaseRuntimeOptions runtimeOptions,
    ILogger<PostgresHealthChecker> logger) : IDatabaseHealthChecker
{
    private static readonly TimeSpan ProbeTimeout = TimeSpan.FromSeconds(15);

    public async Task<DatabaseHealthState> CheckAsync(CancellationToken cancellationToken)
    {
        var connectionString = configuration.GetConnectionString("DefaultConnection");
        if (!DatabaseRuntimeOptions.IsPostgresConfigured(connectionString))
        {
            return runtimeOptions.UseLocalFallback
                ? DatabaseHealthState.Connected
                : DatabaseHealthState.NotConfigured;
        }

        try
        {
            var normalizedConnectionString = PostgresConnectionStringNormalizer.Normalize(connectionString);
            var builder = new NpgsqlConnectionStringBuilder(normalizedConnectionString);
            if (builder.Timeout <= 0 || builder.Timeout > 15)
            {
                builder.Timeout = 15;
            }

            using var cts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            cts.CancelAfter(ProbeTimeout);

            await using var connection = new NpgsqlConnection(builder.ConnectionString);
            await connection.OpenAsync(cts.Token);

            await using var command = new NpgsqlCommand("SELECT 1;", connection);
            await command.ExecuteScalarAsync(cts.Token);

            return DatabaseHealthState.Connected;
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            throw;
        }
        catch (Exception ex)
        {
            // Log only exception type/SQL state, never connection string or credentials.
            var sqlState = ex is PostgresException pg ? pg.SqlState : "none";
            logger.LogWarning(
                "Database health check failed ({ExceptionType}, SqlState={SqlState}).",
                ex.GetType().Name,
                sqlState);
            return DatabaseHealthState.Unreachable;
        }
    }
}

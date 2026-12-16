using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using WorkForceHub.Application.Interfaces;
using WorkForceHub.Infrastructure.Services;

namespace WorkForceHub.Infrastructure;

/// <summary>
/// Registers Infrastructure layer services, persistence, and external adapters.
/// </summary>
public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        _ = configuration;
        services.AddScoped<IDatabaseHealthChecker, PostgresHealthChecker>();
        return services;
    }
}

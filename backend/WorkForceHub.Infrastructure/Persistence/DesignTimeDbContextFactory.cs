using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace WorkForceHub.Infrastructure.Persistence;

/// <summary>
/// Enables offline EF Core design-time migration generation without hardcoding real credentials.
/// </summary>
public sealed class DesignTimeDbContextFactory : IDesignTimeDbContextFactory<ApplicationDbContext>
{
    public ApplicationDbContext CreateDbContext(string[] args)
    {
        var connectionString = Environment.GetEnvironmentVariable("ConnectionStrings__DefaultConnection");
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            connectionString =
                "Host=localhost;Port=5432;Database=workforcehub_design;Username=postgres;Password=design_time_placeholder";
        }

        var optionsBuilder = new DbContextOptionsBuilder<ApplicationDbContext>();
        optionsBuilder.UseNpgsql(
            PostgresConnectionStringNormalizer.Normalize(connectionString),
            npgsql => npgsql.MigrationsHistoryTable(
                "__EFMigrationsHistory",
                ApplicationDbContext.DefaultSchema));

        return new ApplicationDbContext(optionsBuilder.Options);
    }
}

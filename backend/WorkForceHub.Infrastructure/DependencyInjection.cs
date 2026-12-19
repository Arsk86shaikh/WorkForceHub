using System.Security.Cryptography;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using WorkForceHub.Application.Features.Attendance;
using WorkForceHub.Application.Features.Auth;
using WorkForceHub.Application.Features.Clients;
using WorkForceHub.Application.Features.Company;
using WorkForceHub.Application.Features.Dashboard;
using WorkForceHub.Application.Features.Departments;
using WorkForceHub.Application.Features.Employees;
using WorkForceHub.Application.Features.Projects;
using WorkForceHub.Application.Features.Tasks;
using WorkForceHub.Application.Features.Teams;
using WorkForceHub.Application.Interfaces;
using WorkForceHub.Infrastructure.Identity;
using WorkForceHub.Infrastructure.Persistence;
using WorkForceHub.Infrastructure.Services;

namespace WorkForceHub.Infrastructure;

/// <summary>
/// Registers Infrastructure layer services, EF Core DbContext, ASP.NET Core Identity, and external adapters.
/// </summary>
public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration,
        bool isDevelopment)
    {
        _ = configuration;

        var fallbackDevKey = Convert.ToBase64String(RandomNumberGenerator.GetBytes(48));

        services.AddOptions<JwtOptions>()
            .Configure<IConfiguration>((options, config) =>
            {
                config.GetSection(JwtOptions.SectionName).Bind(options);
                if (string.IsNullOrWhiteSpace(options.SigningKey))
                {
                    if (!isDevelopment)
                    {
                        throw new InvalidOperationException(
                            "Jwt:SigningKey must be configured with at least 32 characters.");
                    }

                    options.SigningKey = fallbackDevKey;
                }
                else if (options.SigningKey.Length < 32)
                {
                    throw new InvalidOperationException(
                        "Jwt:SigningKey must be at least 32 characters.");
                }
            });

        services.AddSingleton(serviceProvider =>
        {
            var config = serviceProvider.GetRequiredService<IConfiguration>();
            var hasPostgres = DatabaseRuntimeOptions.IsPostgresConfigured(
                config.GetConnectionString("DefaultConnection"));
            return new DatabaseRuntimeOptions(isDevelopment && !hasPostgres);
        });

        services.AddDbContext<ApplicationDbContext>((serviceProvider, options) =>
        {
            var config = serviceProvider.GetRequiredService<IConfiguration>();
            var runtimeOptions = serviceProvider.GetRequiredService<DatabaseRuntimeOptions>();
            var connectionString = config.GetConnectionString("DefaultConnection");

            if (!runtimeOptions.UseLocalFallback &&
                DatabaseRuntimeOptions.IsPostgresConfigured(connectionString))
            {
                options.UseNpgsql(
                    PostgresConnectionStringNormalizer.Normalize(connectionString),
                    npgsql => npgsql.MigrationsHistoryTable(
                        "__EFMigrationsHistory",
                        ApplicationDbContext.DefaultSchema));
            }
            else if (isDevelopment)
            {
                var localDbName = config["Database:LocalFallbackName"];
                options.UseInMemoryDatabase(
                    string.IsNullOrWhiteSpace(localDbName) ? "WorkForceHub_LocalDev" : localDbName);
            }
            else
            {
                throw new InvalidOperationException(
                    "ConnectionStrings:DefaultConnection must be configured.");
            }
        });

        services
            .AddIdentityCore<ApplicationUser>(options =>
            {
                options.User.RequireUniqueEmail = true;

                options.Password.RequiredLength = 10;
                options.Password.RequireDigit = true;
                options.Password.RequireLowercase = true;
                options.Password.RequireUppercase = true;
                options.Password.RequireNonAlphanumeric = true;
                options.Password.RequiredUniqueChars = 4;

                options.Lockout.AllowedForNewUsers = true;
                options.Lockout.MaxFailedAccessAttempts = 5;
                options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
            })
            .AddRoles<ApplicationRole>()
            .AddEntityFrameworkStores<ApplicationDbContext>();

        services.AddSingleton<ITokenService, JwtTokenService>();
        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<IDashboardService, DashboardService>();
        services.AddScoped<ICompanyService, CompanyService>();
        services.AddScoped<IDepartmentService, DepartmentService>();
        services.AddScoped<IEmployeeService, EmployeeService>();
        services.AddScoped<ITeamService, TeamService>();
        services.AddScoped<IClientService, ClientService>();
        services.AddScoped<IProjectService, ProjectService>();
        services.AddScoped<ITaskService, TaskService>();
        services.AddScoped<IAttendanceService, AttendanceService>();
        services.AddScoped<IDatabaseHealthChecker, PostgresHealthChecker>();

        return services;
    }
}

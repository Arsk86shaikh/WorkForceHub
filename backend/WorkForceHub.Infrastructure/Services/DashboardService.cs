using Microsoft.EntityFrameworkCore;
using WorkForceHub.Application.Common;
using WorkForceHub.Application.Features.Dashboard;
using WorkForceHub.Domain.Enums;
using WorkForceHub.Infrastructure.Persistence;

namespace WorkForceHub.Infrastructure.Services;

/// <summary>
/// Builds role-scoped dashboard metrics directly from database queries.
/// Non-admin users never receive company-wide user counts.
/// </summary>
public sealed class DashboardService(ApplicationDbContext dbContext) : IDashboardService
{
    public async Task<Result<DashboardSummaryDto>> GetSummaryAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        var user = await dbContext.Users
            .AsNoTracking()
            .SingleOrDefaultAsync(u => u.Id == userId, cancellationToken);

        if (user is null || !user.IsActive)
        {
            return Result<DashboardSummaryDto>.Unauthorized("User session is no longer active.");
        }

        var roles = await dbContext.UserRoles
            .AsNoTracking()
            .Where(ur => ur.UserId == userId)
            .Join(
                dbContext.Roles.AsNoTracking(),
                ur => ur.RoleId,
                r => r.Id,
                (_, r) => r.Name!)
            .ToArrayAsync(cancellationToken);

        var primaryRole = roles.FirstOrDefault() ?? AppRoles.Worker;
        var now = DateTimeOffset.UtcNow;

        var activeSessionCount = await dbContext.RefreshTokens
            .AsNoTracking()
            .CountAsync(
                rt => rt.UserId == userId && rt.RevokedAtUtc == null && rt.ExpiresAtUtc > now,
                cancellationToken);

        AdminDashboardMetricsDto? adminMetrics = null;
        if (roles.Contains(AppRoles.CompanyAdmin, StringComparer.Ordinal))
        {
            var totalUsers = await dbContext.Users.AsNoTracking().CountAsync(cancellationToken);
            var activeUsers = await dbContext.Users.AsNoTracking().CountAsync(u => u.IsActive, cancellationToken);

            var roleCounts = await dbContext.UserRoles
                .AsNoTracking()
                .Join(
                    dbContext.Roles.AsNoTracking(),
                    ur => ur.RoleId,
                    r => r.Id,
                    (_, r) => r.Name!)
                .GroupBy(name => name)
                .Select(g => new { Role = g.Key, Count = g.Count() })
                .ToListAsync(cancellationToken);

            var countLookup = roleCounts.ToDictionary(x => x.Role, x => x.Count, StringComparer.Ordinal);
            var breakdown = AppRoles.All
                .Select(role => new RoleBreakdownDto(role, countLookup.GetValueOrDefault(role, 0)))
                .ToList();

            adminMetrics = new AdminDashboardMetricsDto(
                totalUsers,
                activeUsers,
                totalUsers - activeUsers,
                breakdown);
        }

        return Result<DashboardSummaryDto>.Success(new DashboardSummaryDto(
            primaryRole,
            "connected",
            activeSessionCount,
            now,
            GetCapabilitiesForRole(primaryRole),
            adminMetrics));
    }

    private static IReadOnlyList<string> GetCapabilitiesForRole(string role) => role switch
    {
        AppRoles.CompanyAdmin =>
        [
            "Provision and activate/deactivate workforce accounts across all 5 roles",
            "Configure company profile, departments, designations, and audit oversight",
            "Full visibility across all projects, teams, reports, and security events"
        ],
        AppRoles.ProjectManager =>
        [
            "Manage assigned construction projects, milestones, and member rosters",
            "Create project tasks, assign eligible project members, and review submissions",
            "Track project budgets, deadlines, overdue work, and project reports"
        ],
        AppRoles.Supervisor =>
        [
            "Lead assigned field crews and coordinate daily site execution",
            "Distribute tasks among team members and update progress status",
            "Review crew attendance logs and coordinate site leave coverage"
        ],
        AppRoles.Worker =>
        [
            "View authorized projects and assigned field tasks",
            "Update task execution status (In Progress / In Review) with comments",
            "Record daily check-in/check-out attendance and submit leave requests"
        ],
        AppRoles.Client =>
        [
            "Read-only visibility into explicitly linked client construction projects",
            "Track shared project milestones and approved progress updates",
            "Submit client feedback and milestone approvals where enabled"
        ],
        _ => []
    };
}

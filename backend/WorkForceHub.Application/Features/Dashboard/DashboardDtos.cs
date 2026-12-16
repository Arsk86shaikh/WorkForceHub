using WorkForceHub.Application.Common;

namespace WorkForceHub.Application.Features.Dashboard;

public sealed record RoleBreakdownDto(string Role, int Count);

public sealed record AdminDashboardMetricsDto(
    int TotalUsers,
    int ActiveUsers,
    int DeactivatedUsers,
    IReadOnlyList<RoleBreakdownDto> UsersByRole);

public sealed record DashboardSummaryDto(
    string PrimaryRole,
    string DatabaseStatus,
    int ActiveSessionCount,
    DateTimeOffset ServerTimeUtc,
    IReadOnlyList<string> Capabilities,
    AdminDashboardMetricsDto? AdminMetrics);

public interface IDashboardService
{
    Task<Result<DashboardSummaryDto>> GetSummaryAsync(
        Guid userId,
        CancellationToken cancellationToken);
}

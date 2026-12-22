using WorkForceHub.Application.Common;

namespace WorkForceHub.Application.Features.Attendance;

/// <summary>
/// Manages server-timestamped attendance sessions, 8-hour shifts, 1-hour lunch breaks, and role-scoped visibility.
/// </summary>
public interface IAttendanceService
{
    Task<AttendanceRecordDto?> GetCurrentSessionAsync(
        Guid currentUserId,
        CancellationToken cancellationToken);

    Task<AttendanceSummaryDto> GetSummaryAsync(
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken);

    Task<PagedResult<AttendanceRecordDto>> ListAsync(
        AttendanceQueryParams query,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken);

    Task<Result<AttendanceRecordDto>> CheckInAsync(
        CheckInRequest request,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken);

    Task<Result<AttendanceRecordDto>> StartLunchBreakAsync(
        Guid currentUserId,
        CancellationToken cancellationToken);

    Task<Result<AttendanceRecordDto>> EndLunchBreakAsync(
        Guid currentUserId,
        CancellationToken cancellationToken);

    Task<Result<AttendanceRecordDto>> CheckOutAsync(
        CheckOutRequest request,
        Guid currentUserId,
        CancellationToken cancellationToken);

    Task<Result<AttendanceRecordDto>> UpdateOvertimeAsync(
        Guid id,
        UpdateOvertimeRequest request,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken);

    Task<Result> DeleteAsync(
        Guid id,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken);
}

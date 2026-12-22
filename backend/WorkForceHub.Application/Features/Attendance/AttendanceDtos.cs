using System.ComponentModel.DataAnnotations;
using WorkForceHub.Domain.Entities;
using WorkForceHub.Domain.Enums;

namespace WorkForceHub.Application.Features.Attendance;

public sealed record AttendanceRecordDto(
    Guid Id,
    Guid CompanyId,
    Guid UserId,
    Guid? EmployeeId,
    string EmployeeName,
    string? EmployeeCode,
    string UserRole,
    string ShiftName,
    string? DepartmentName,
    DateOnly WorkDate,
    string? SiteLocation,
    DateTimeOffset CheckInAtUtc,
    DateTimeOffset? LunchBreakStartAtUtc,
    DateTimeOffset? LunchBreakEndAtUtc,
    DateTimeOffset? CheckOutAtUtc,
    int ScheduledWorkMinutes,
    int LunchBreakAllowanceMinutes,
    int TotalBreakMinutes,
    int GrossMinutes,
    int NetWorkMinutes,
    int ExtraHoursMinutes,
    int OvertimeMinutes,
    string? OvertimeReason,
    bool IsBreakExceeded,
    AttendanceStatus Status,
    string? Notes,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc);

public sealed record AttendanceSummaryDto(
    DateOnly TodayDate,
    int ScheduledWorkMinutes,
    int LunchBreakAllowanceMinutes,
    int MaxOvertimeMinutes,
    int PresentTodayCount,
    int OnBreakTodayCount,
    int CompletedTodayCount,
    int MyMonthlyDaysCount,
    int MyMonthlyNetMinutes,
    int MyMonthlyOvertimeMinutes);

public sealed record AttendanceQueryParams(
    int Page = 1,
    int PageSize = 25,
    DateOnly? FromDate = null,
    DateOnly? ToDate = null,
    AttendanceStatus? Status = null,
    string? Search = null,
    bool MineOnly = false);

public sealed record CheckInRequest
{
    [StringLength(60)]
    public string? ShiftName { get; init; }

    [Range(60, 960)]
    public int? ScheduledWorkMinutes { get; init; }

    [Range(0, 180)]
    public int? LunchBreakAllowanceMinutes { get; init; }

    [StringLength(150)]
    public string? SiteLocation { get; init; }

    [StringLength(500)]
    public string? Notes { get; init; }
}

public sealed record CheckOutRequest
{
    [StringLength(500)]
    public string? Notes { get; init; }
}

public sealed record UpdateOvertimeRequest
{
    [Range(0, AttendanceRecord.MaxOvertimeMinutes)]
    public int ExtraHoursMinutes { get; init; }

    [StringLength(300)]
    public string? Reason { get; init; }
}

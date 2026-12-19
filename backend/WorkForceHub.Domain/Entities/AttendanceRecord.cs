using WorkForceHub.Domain.Enums;

namespace WorkForceHub.Domain.Entities;

/// <summary>
/// Server-timestamped daily shift attendance record supporting 8-hour net shifts and 1-hour lunch breaks.
/// </summary>
public sealed class AttendanceRecord
{
    public const int DefaultScheduledWorkMinutes = 480; // 8 hours net work
    public const int DefaultLunchBreakAllowanceMinutes = 60; // 1 hour lunch break

    private AttendanceRecord()
    {
    }

    public Guid Id { get; private set; }
    public Guid CompanyId { get; private set; }
    public Guid UserId { get; private set; }
    public Guid? EmployeeId { get; private set; }
    public string UserRole { get; private set; } = string.Empty;
    public DateOnly WorkDate { get; private set; }
    public string? SiteLocation { get; private set; }
    public DateTimeOffset CheckInAtUtc { get; private set; }
    public DateTimeOffset? LunchBreakStartAtUtc { get; private set; }
    public DateTimeOffset? LunchBreakEndAtUtc { get; private set; }
    public DateTimeOffset? CheckOutAtUtc { get; private set; }
    public int ScheduledWorkMinutes { get; private set; }
    public int LunchBreakAllowanceMinutes { get; private set; }
    public int TotalBreakMinutes { get; private set; }
    public int GrossMinutes { get; private set; }
    public int NetWorkMinutes { get; private set; }
    public int OvertimeMinutes { get; private set; }
    public AttendanceStatus Status { get; private set; }
    public string? Notes { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public bool IsOpen => CheckOutAtUtc is null;

    public static AttendanceRecord CheckIn(
        Guid companyId,
        Guid userId,
        Guid? employeeId,
        string userRole,
        DateOnly workDate,
        string? siteLocation,
        string? notes,
        DateTimeOffset utcNow,
        int scheduledWorkMinutes = DefaultScheduledWorkMinutes,
        int lunchBreakAllowanceMinutes = DefaultLunchBreakAllowanceMinutes)
    {
        if (companyId == Guid.Empty)
        {
            throw new ArgumentException("CompanyId is required.", nameof(companyId));
        }

        if (userId == Guid.Empty)
        {
            throw new ArgumentException("UserId is required.", nameof(userId));
        }

        return new AttendanceRecord
        {
            Id = Guid.CreateVersion7(),
            CompanyId = companyId,
            UserId = userId,
            EmployeeId = employeeId,
            UserRole = string.IsNullOrWhiteSpace(userRole) ? "Worker" : userRole.Trim(),
            WorkDate = workDate,
            SiteLocation = string.IsNullOrWhiteSpace(siteLocation) ? null : siteLocation.Trim(),
            CheckInAtUtc = utcNow,
            ScheduledWorkMinutes = scheduledWorkMinutes > 0 ? scheduledWorkMinutes : DefaultScheduledWorkMinutes,
            LunchBreakAllowanceMinutes = lunchBreakAllowanceMinutes >= 0 ? lunchBreakAllowanceMinutes : DefaultLunchBreakAllowanceMinutes,
            TotalBreakMinutes = 0,
            GrossMinutes = 0,
            NetWorkMinutes = 0,
            OvertimeMinutes = 0,
            Status = AttendanceStatus.CheckedIn,
            Notes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim(),
            CreatedAtUtc = utcNow,
            UpdatedAtUtc = utcNow
        };
    }

    public bool TryStartLunchBreak(DateTimeOffset utcNow, out string error)
    {
        if (!IsOpen)
        {
            error = "Cannot start a lunch break on a closed shift.";
            return false;
        }

        if (Status == AttendanceStatus.OnBreak)
        {
            error = "Lunch break is already active.";
            return false;
        }

        if (utcNow < CheckInAtUtc)
        {
            error = "Break start time cannot be earlier than check-in time.";
            return false;
        }

        LunchBreakStartAtUtc = utcNow;
        LunchBreakEndAtUtc = null;
        Status = AttendanceStatus.OnBreak;
        UpdatedAtUtc = utcNow;
        error = string.Empty;
        return true;
    }

    public bool TryEndLunchBreak(DateTimeOffset utcNow, out string error)
    {
        if (!IsOpen)
        {
            error = "Cannot end a lunch break on a closed shift.";
            return false;
        }

        if (Status != AttendanceStatus.OnBreak || !LunchBreakStartAtUtc.HasValue)
        {
            error = "No active lunch break to end.";
            return false;
        }

        var breakMinutes = Math.Max(0, (int)Math.Round((utcNow - LunchBreakStartAtUtc.Value).TotalMinutes));
        TotalBreakMinutes += breakMinutes;
        LunchBreakEndAtUtc = utcNow;
        Status = AttendanceStatus.CheckedIn;
        UpdatedAtUtc = utcNow;
        error = string.Empty;
        return true;
    }

    public bool TryCheckOut(DateTimeOffset utcNow, string? notes, out string error)
    {
        if (!IsOpen)
        {
            error = "This shift session is already checked out.";
            return false;
        }

        if (utcNow < CheckInAtUtc)
        {
            error = "Check-out time cannot be earlier than check-in time.";
            return false;
        }

        if (Status == AttendanceStatus.OnBreak && LunchBreakStartAtUtc.HasValue)
        {
            var openBreakMinutes = Math.Max(0, (int)Math.Round((utcNow - LunchBreakStartAtUtc.Value).TotalMinutes));
            TotalBreakMinutes += openBreakMinutes;
            LunchBreakEndAtUtc = utcNow;
        }

        CheckOutAtUtc = utcNow;
        GrossMinutes = Math.Max(0, (int)Math.Round((utcNow - CheckInAtUtc).TotalMinutes));
        NetWorkMinutes = Math.Max(0, GrossMinutes - TotalBreakMinutes);
        OvertimeMinutes = Math.Max(0, NetWorkMinutes - ScheduledWorkMinutes);

        Status = NetWorkMinutes >= ScheduledWorkMinutes
            ? AttendanceStatus.Completed
            : NetWorkMinutes >= ScheduledWorkMinutes / 2
                ? AttendanceStatus.ShortShift
                : AttendanceStatus.HalfDay;

        if (!string.IsNullOrWhiteSpace(notes))
        {
            Notes = string.IsNullOrWhiteSpace(Notes)
                ? notes.Trim()
                : $"{Notes.Trim()} | {notes.Trim()}";
        }

        UpdatedAtUtc = utcNow;
        error = string.Empty;
        return true;
    }

    public (int LiveGrossMinutes, int LiveBreakMinutes, int LiveNetMinutes) CalculateLiveMinutes(DateTimeOffset utcNow)
    {
        if (!IsOpen)
        {
            return (GrossMinutes, TotalBreakMinutes, NetWorkMinutes);
        }

        var liveGross = Math.Max(0, (int)Math.Floor((utcNow - CheckInAtUtc).TotalMinutes));
        var activeBreak = Status == AttendanceStatus.OnBreak && LunchBreakStartAtUtc.HasValue
            ? Math.Max(0, (int)Math.Floor((utcNow - LunchBreakStartAtUtc.Value).TotalMinutes))
            : 0;
        var liveBreak = TotalBreakMinutes + activeBreak;
        var liveNet = Math.Max(0, liveGross - liveBreak);
        return (liveGross, liveBreak, liveNet);
    }
}

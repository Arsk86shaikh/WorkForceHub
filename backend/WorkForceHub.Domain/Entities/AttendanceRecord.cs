using WorkForceHub.Domain.Enums;

namespace WorkForceHub.Domain.Entities;

/// <summary>
/// Server-timestamped daily shift attendance record supporting 8-hour net shifts and 1-hour lunch breaks.
/// </summary>
public sealed class AttendanceRecord
{
    public const int DefaultScheduledWorkMinutes = 480; // 8 hours net work
    public const int DefaultLunchBreakAllowanceMinutes = 60; // 1 hour lunch break
    public const int MaxOvertimeMinutes = 120; // 2 hours max overtime per shift

    private AttendanceRecord()
    {
    }

    public Guid Id { get; private set; }
    public Guid CompanyId { get; private set; }
    public Guid UserId { get; private set; }
    public Guid? EmployeeId { get; private set; }
    public string UserRole { get; private set; } = string.Empty;
    public string ShiftName { get; private set; } = "General Shift";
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
    public int ExtraHoursMinutes { get; private set; }
    public int OvertimeMinutes { get; private set; }
    public string? OvertimeReason { get; private set; }
    public AttendanceStatus Status { get; private set; }
    public string? Notes { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public bool IsOpen => CheckOutAtUtc is null;
    public int MaxNetWorkMinutes => ScheduledWorkMinutes + MaxOvertimeMinutes;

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
        int lunchBreakAllowanceMinutes = DefaultLunchBreakAllowanceMinutes,
        string? shiftName = null)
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
            ShiftName = string.IsNullOrWhiteSpace(shiftName) ? "General Shift" : shiftName.Trim(),
            WorkDate = workDate,
            SiteLocation = string.IsNullOrWhiteSpace(siteLocation) ? null : siteLocation.Trim(),
            CheckInAtUtc = utcNow,
            ScheduledWorkMinutes = scheduledWorkMinutes > 0 ? scheduledWorkMinutes : DefaultScheduledWorkMinutes,
            LunchBreakAllowanceMinutes = lunchBreakAllowanceMinutes >= 0 ? lunchBreakAllowanceMinutes : DefaultLunchBreakAllowanceMinutes,
            TotalBreakMinutes = 0,
            GrossMinutes = 0,
            NetWorkMinutes = 0,
            ExtraHoursMinutes = 0,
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
        var rawNetMinutes = Math.Max(0, GrossMinutes - TotalBreakMinutes);
        NetWorkMinutes = Math.Min(rawNetMinutes, MaxNetWorkMinutes);

        var rawAutoOvertime = Math.Max(0, rawNetMinutes - ScheduledWorkMinutes);
        OvertimeMinutes = Math.Min(MaxOvertimeMinutes, rawAutoOvertime + ExtraHoursMinutes);

        Status = NetWorkMinutes >= ScheduledWorkMinutes
            ? AttendanceStatus.Completed
            : NetWorkMinutes >= ScheduledWorkMinutes / 2
                ? AttendanceStatus.ShortShift
                : AttendanceStatus.HalfDay;

        if (!string.IsNullOrWhiteSpace(notes))
        {
            Notes = AppendNote(Notes, notes.Trim());
        }

        if (rawNetMinutes > MaxNetWorkMinutes)
        {
            var elapsedHours = rawNetMinutes / 60;
            var elapsedMins = rawNetMinutes % 60;
            var capNote = $"Auto-capped to {ScheduledWorkMinutes / 60}h shift + max {MaxOvertimeMinutes / 60}h OT (elapsed {elapsedHours}h {elapsedMins:D2}m)";
            Notes = AppendNote(Notes, capNote);
        }

        UpdatedAtUtc = utcNow;
        error = string.Empty;
        return true;
    }

    public bool TrySetExtraHours(int extraHoursMinutes, string? reason, DateTimeOffset utcNow, out string error)
    {
        if (extraHoursMinutes < 0 || extraHoursMinutes > MaxOvertimeMinutes)
        {
            error = $"Overtime hours must be between 0 and {MaxOvertimeMinutes / 60} hours ({MaxOvertimeMinutes} minutes).";
            return false;
        }

        ExtraHoursMinutes = extraHoursMinutes;
        OvertimeReason = string.IsNullOrWhiteSpace(reason) ? null : reason.Trim();
        var autoOvertime = IsOpen ? 0 : Math.Max(0, NetWorkMinutes - ScheduledWorkMinutes);
        OvertimeMinutes = Math.Min(MaxOvertimeMinutes, autoOvertime + ExtraHoursMinutes);
        UpdatedAtUtc = utcNow;
        error = string.Empty;
        return true;
    }

    public int CalculateEffectiveOvertimeMinutes(DateTimeOffset utcNow)
    {
        if (!IsOpen)
        {
            return Math.Min(MaxOvertimeMinutes, Math.Max(0, OvertimeMinutes));
        }

        var (_, _, liveNet) = CalculateLiveMinutes(utcNow);
        var autoOvertime = Math.Max(0, liveNet - ScheduledWorkMinutes);
        return Math.Min(MaxOvertimeMinutes, autoOvertime + ExtraHoursMinutes);
    }

    public (int LiveGrossMinutes, int LiveBreakMinutes, int LiveNetMinutes) CalculateLiveMinutes(DateTimeOffset utcNow)
    {
        if (!IsOpen)
        {
            return (GrossMinutes, TotalBreakMinutes, Math.Min(NetWorkMinutes, MaxNetWorkMinutes));
        }

        var liveGross = Math.Max(0, (int)Math.Floor((utcNow - CheckInAtUtc).TotalMinutes));
        var activeBreak = Status == AttendanceStatus.OnBreak && LunchBreakStartAtUtc.HasValue
            ? Math.Max(0, (int)Math.Floor((utcNow - LunchBreakStartAtUtc.Value).TotalMinutes))
            : 0;
        var liveBreak = TotalBreakMinutes + activeBreak;
        var rawNet = Math.Max(0, liveGross - liveBreak);
        var liveNet = Math.Min(rawNet, MaxNetWorkMinutes);
        return (liveGross, liveBreak, liveNet);
    }

    private static string AppendNote(string? existing, string addition)
    {
        var combined = string.IsNullOrWhiteSpace(existing)
            ? addition
            : $"{existing.Trim()} | {addition}";
        return combined.Length <= 500 ? combined : combined[..500];
    }
}

using WorkForceHub.Domain.Entities;
using WorkForceHub.Domain.Enums;

namespace WorkForceHub.UnitTests;

public sealed class AttendanceDomainTests
{
    private static readonly Guid CompanyId = Guid.CreateVersion7();
    private static readonly Guid UserId = Guid.CreateVersion7();
    private static readonly DateOnly WorkDate = new(2026, 12, 19);

    [Fact]
    public void CheckIn_InitializesEightHourShiftAndOneHourLunchBreak()
    {
        var start = new DateTimeOffset(2026, 12, 19, 9, 0, 0, TimeSpan.Zero);
        var record = AttendanceRecord.CheckIn(CompanyId, UserId, null, "Worker", WorkDate, "Pune Site", null, start);

        Assert.True(record.IsOpen);
        Assert.Equal(AttendanceStatus.CheckedIn, record.Status);
        Assert.Equal(480, record.ScheduledWorkMinutes);
        Assert.Equal(60, record.LunchBreakAllowanceMinutes);
        Assert.Equal(0, record.TotalBreakMinutes);
    }

    [Fact]
    public void NineHourSpan_WithOneHourLunchBreak_CompletesEightHourShiftWithZeroOvertime()
    {
        var checkIn = new DateTimeOffset(2026, 12, 19, 9, 0, 0, TimeSpan.Zero);
        var breakStart = checkIn.AddHours(4);
        var breakEnd = breakStart.AddHours(1);
        var checkOut = checkIn.AddHours(9);

        var record = AttendanceRecord.CheckIn(CompanyId, UserId, null, "Supervisor", WorkDate, "Main Site", null, checkIn);

        Assert.True(record.TryStartLunchBreak(breakStart, out _));
        Assert.Equal(AttendanceStatus.OnBreak, record.Status);
        Assert.False(record.TryStartLunchBreak(breakStart.AddMinutes(5), out _));

        Assert.True(record.TryEndLunchBreak(breakEnd, out _));
        Assert.Equal(AttendanceStatus.CheckedIn, record.Status);
        Assert.Equal(60, record.TotalBreakMinutes);

        Assert.True(record.TryCheckOut(checkOut, "Done for the day", out _));
        Assert.False(record.IsOpen);
        Assert.Equal(540, record.GrossMinutes);
        Assert.Equal(60, record.TotalBreakMinutes);
        Assert.Equal(480, record.NetWorkMinutes);
        Assert.Equal(0, record.OvertimeMinutes);
        Assert.Equal(AttendanceStatus.Completed, record.Status);
    }

    [Fact]
    public void TenHourSpan_WithOneHourLunchBreak_RecordsOneHourOvertime()
    {
        var checkIn = new DateTimeOffset(2026, 12, 19, 9, 0, 0, TimeSpan.Zero);
        var record = AttendanceRecord.CheckIn(CompanyId, UserId, null, "ProjectManager", WorkDate, null, null, checkIn);

        Assert.True(record.TryStartLunchBreak(checkIn.AddHours(4), out _));
        Assert.True(record.TryEndLunchBreak(checkIn.AddHours(5), out _));
        Assert.True(record.TryCheckOut(checkIn.AddHours(10), null, out _));

        Assert.Equal(540, record.NetWorkMinutes);
        Assert.Equal(60, record.OvertimeMinutes);
        Assert.Equal(AttendanceStatus.Completed, record.Status);
    }

    [Fact]
    public void CheckOutWhileOnBreak_AutoClosesBreakAndDeductsBreakMinutes()
    {
        var checkIn = new DateTimeOffset(2026, 12, 19, 9, 0, 0, TimeSpan.Zero);
        var record = AttendanceRecord.CheckIn(CompanyId, UserId, null, "Worker", WorkDate, null, null, checkIn);

        Assert.True(record.TryStartLunchBreak(checkIn.AddHours(4), out _));
        Assert.True(record.TryCheckOut(checkIn.AddHours(5), null, out _));

        Assert.Equal(60, record.TotalBreakMinutes);
        Assert.Equal(240, record.NetWorkMinutes);
        Assert.Equal(AttendanceStatus.ShortShift, record.Status);
        Assert.False(record.TryCheckOut(checkIn.AddHours(6), null, out _));
    }

    [Fact]
    public void LessThanFourHoursNetWork_ClassifiesAsHalfDay()
    {
        var checkIn = new DateTimeOffset(2026, 12, 19, 9, 0, 0, TimeSpan.Zero);
        var record = AttendanceRecord.CheckIn(CompanyId, UserId, null, "Worker", WorkDate, null, null, checkIn);

        Assert.True(record.TryCheckOut(checkIn.AddHours(3), null, out _));
        Assert.Equal(180, record.NetWorkMinutes);
        Assert.Equal(AttendanceStatus.HalfDay, record.Status);
    }

    [Fact]
    public void ExtendedSession_OverTenHours_CapsNetWorkAtTenHoursAndOvertimeAtTwoHours()
    {
        var checkIn = new DateTimeOffset(2026, 12, 19, 9, 59, 18, TimeSpan.Zero);
        var checkOut = checkIn.AddMinutes(2734); // 45h 34m elapsed
        var record = AttendanceRecord.CheckIn(CompanyId, UserId, null, "CompanyAdmin", WorkDate, null, null, checkIn);

        Assert.True(record.TryCheckOut(checkOut, null, out _));

        Assert.Equal(2734, record.GrossMinutes);
        Assert.Equal(600, record.NetWorkMinutes);
        Assert.Equal(120, record.OvertimeMinutes);
        Assert.Equal(AttendanceStatus.Completed, record.Status);
        Assert.Contains("45h 34m", record.Notes);
    }

    [Fact]
    public void TrySetExtraHours_EnforcesMaxTwoHoursAndCapsCombinedOvertime()
    {
        var checkIn = new DateTimeOffset(2026, 12, 19, 9, 0, 0, TimeSpan.Zero);
        var record = AttendanceRecord.CheckIn(CompanyId, UserId, null, "Worker", WorkDate, null, null, checkIn);

        Assert.False(record.TrySetExtraHours(121, "Too much OT", checkIn, out var error));
        Assert.Contains("2 hours", error);

        Assert.True(record.TrySetExtraHours(90, "Urgent concrete pour", checkIn, out _));
        Assert.Equal(90, record.ExtraHoursMinutes);
        Assert.Equal(90, record.OvertimeMinutes);
        Assert.Equal(90, record.CalculateEffectiveOvertimeMinutes(checkIn.AddHours(1)));

        // Auto OT (60m from 9h net) + Extra OT (90m) is capped at 120m total.
        Assert.True(record.TryCheckOut(checkIn.AddHours(9), null, out _));
        Assert.Equal(540, record.NetWorkMinutes);
        Assert.Equal(120, record.OvertimeMinutes);
    }

    [Fact]
    public void OpenSession_OverTenHours_CapsLiveNetMinutesAndEffectiveOvertime()
    {
        var checkIn = new DateTimeOffset(2026, 12, 19, 9, 0, 0, TimeSpan.Zero);
        var record = AttendanceRecord.CheckIn(CompanyId, UserId, null, "Supervisor", WorkDate, null, null, checkIn);

        var now = checkIn.AddHours(45).AddMinutes(34);
        var (liveGross, liveBreak, liveNet) = record.CalculateLiveMinutes(now);

        Assert.Equal(2734, liveGross);
        Assert.Equal(0, liveBreak);
        Assert.Equal(600, liveNet);
        Assert.Equal(120, record.CalculateEffectiveOvertimeMinutes(now));
    }
}

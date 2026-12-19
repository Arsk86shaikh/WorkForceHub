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
}

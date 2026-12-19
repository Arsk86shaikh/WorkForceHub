namespace WorkForceHub.Domain.Enums;

/// <summary>
/// Tracks the lifecycle and shift-completion classification of a daily attendance session.
/// </summary>
public enum AttendanceStatus
{
    CheckedIn = 0,
    OnBreak = 1,
    Completed = 2,
    ShortShift = 3,
    HalfDay = 4
}

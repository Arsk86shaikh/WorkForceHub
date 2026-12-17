namespace WorkForceHub.Domain.Enums;

/// <summary>
/// Operational allocation state for field and office personnel.
/// </summary>
public enum AvailabilityStatus
{
    Available = 0,
    Assigned = 1,
    OnSite = 2,
    OnLeave = 3,
    Unavailable = 4
}

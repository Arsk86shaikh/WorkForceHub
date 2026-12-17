namespace WorkForceHub.Domain.Enums;

/// <summary>
/// Employment lifecycle status for workforce personnel; records are deactivated rather than hard-deleted.
/// </summary>
public enum EmploymentStatus
{
    Active = 0,
    OnLeave = 1,
    Suspended = 2,
    Inactive = 3
}

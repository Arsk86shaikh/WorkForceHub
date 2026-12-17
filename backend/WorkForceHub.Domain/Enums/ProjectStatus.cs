namespace WorkForceHub.Domain.Enums;

/// <summary>
/// Lifecycle status for construction projects matching Blueprint FR-04.
/// </summary>
public enum ProjectStatus
{
    Planning = 0,
    Active = 1,
    OnHold = 2,
    Completed = 3,
    Cancelled = 4,
    Archived = 5
}

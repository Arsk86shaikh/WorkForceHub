namespace WorkForceHub.Domain.Enums;

/// <summary>
/// Execution and review lifecycle states for project tasks.
/// </summary>
public enum WorkTaskStatus
{
    Pending = 0,
    InProgress = 1,
    InReview = 2,
    Completed = 3,
    Rejected = 4,
    OnHold = 5
}

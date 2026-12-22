using WorkForceHub.Domain.Enums;

namespace WorkForceHub.Domain.Entities;

/// <summary>
/// Project-scoped unit of work with priority, deadline, employee assignment, and manager review transitions.
/// </summary>
public sealed class WorkTask
{
    private static readonly IReadOnlyDictionary<WorkTaskStatus, WorkTaskStatus[]> AllowedTransitions =
        new Dictionary<WorkTaskStatus, WorkTaskStatus[]>
        {
            [WorkTaskStatus.Pending] = [WorkTaskStatus.InProgress, WorkTaskStatus.OnHold, WorkTaskStatus.InReview, WorkTaskStatus.Completed],
            [WorkTaskStatus.InProgress] = [WorkTaskStatus.Pending, WorkTaskStatus.OnHold, WorkTaskStatus.InReview, WorkTaskStatus.Completed],
            [WorkTaskStatus.OnHold] = [WorkTaskStatus.Pending, WorkTaskStatus.InProgress],
            [WorkTaskStatus.InReview] = [WorkTaskStatus.InProgress, WorkTaskStatus.OnHold, WorkTaskStatus.Completed, WorkTaskStatus.Rejected],
            [WorkTaskStatus.Rejected] = [WorkTaskStatus.Pending, WorkTaskStatus.InProgress],
            [WorkTaskStatus.Completed] = [WorkTaskStatus.InReview, WorkTaskStatus.InProgress]
        };

    private WorkTask()
    {
    }

    public Guid Id { get; private set; }
    public Guid CompanyId { get; private set; }
    public Guid ProjectId { get; private set; }
    public Guid? WorkListId { get; private set; }
    public Guid? AssignedToEmployeeId { get; private set; }
    public Guid? CreatedByUserId { get; private set; }
    public string Title { get; private set; } = string.Empty;
    public string? Description { get; private set; }
    public WorkTaskStatus Status { get; private set; }
    public PriorityLevel Priority { get; private set; }
    public DateOnly? DueDate { get; private set; }
    public string? RejectionReason { get; private set; }
    public string? HoldReason { get; private set; }
    public bool IsVerified { get; private set; }
    public Guid? VerifiedByUserId { get; private set; }
    public DateTimeOffset? VerifiedAtUtc { get; private set; }
    public string? VerificationNote { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public static WorkTask Create(
        Guid companyId,
        Guid projectId,
        string title,
        string? description,
        PriorityLevel priority,
        DateOnly? dueDate,
        Guid? assignedToEmployeeId,
        Guid? createdByUserId,
        DateTimeOffset utcNow,
        Guid? workListId = null)
    {
        if (companyId == Guid.Empty)
        {
            throw new ArgumentException("CompanyId is required.", nameof(companyId));
        }

        if (projectId == Guid.Empty)
        {
            throw new ArgumentException("ProjectId is required.", nameof(projectId));
        }

        var task = new WorkTask
        {
            Id = Guid.CreateVersion7(),
            CompanyId = companyId,
            ProjectId = projectId,
            CreatedByUserId = createdByUserId,
            Status = WorkTaskStatus.Pending,
            CreatedAtUtc = utcNow
        };

        task.UpdateDetails(title, description, priority, dueDate, assignedToEmployeeId, utcNow, workListId);
        return task;
    }

    public void UpdateDetails(
        string title,
        string? description,
        PriorityLevel priority,
        DateOnly? dueDate,
        Guid? assignedToEmployeeId,
        DateTimeOffset utcNow,
        Guid? workListId = null)
    {
        if (string.IsNullOrWhiteSpace(title))
        {
            throw new ArgumentException("Task title is required.", nameof(title));
        }

        Title = title.Trim();
        Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
        Priority = priority;
        DueDate = dueDate;
        AssignedToEmployeeId = assignedToEmployeeId;
        WorkListId = workListId;
        UpdatedAtUtc = utcNow;
    }

    public bool TryTransitionStatus(WorkTaskStatus nextStatus, string? reason, DateTimeOffset utcNow, out string error)
    {
        if (Status == nextStatus)
        {
            error = string.Empty;
            return true;
        }

        if (!AllowedTransitions.TryGetValue(Status, out var targets) || !targets.Contains(nextStatus))
        {
            error = $"Cannot transition task from '{Status}' to '{nextStatus}'.";
            return false;
        }

        if (nextStatus == WorkTaskStatus.Rejected && string.IsNullOrWhiteSpace(reason))
        {
            error = "A rejection reason is required when rejecting a task.";
            return false;
        }

        Status = nextStatus;
        RejectionReason = nextStatus == WorkTaskStatus.Rejected
            ? reason!.Trim()
            : nextStatus == WorkTaskStatus.Completed
                ? null
                : RejectionReason;
        HoldReason = nextStatus == WorkTaskStatus.OnHold
            ? (string.IsNullOrWhiteSpace(reason) ? "Temporarily paused." : reason.Trim())
            : null;

        // Reopening a completed task clears prior verification so it must be re-verified.
        if (nextStatus is WorkTaskStatus.Pending or WorkTaskStatus.InProgress or WorkTaskStatus.OnHold or WorkTaskStatus.Rejected)
        {
            IsVerified = false;
            VerifiedByUserId = null;
            VerifiedAtUtc = null;
            VerificationNote = null;
        }

        UpdatedAtUtc = utcNow;
        error = string.Empty;
        return true;
    }

    public bool TryVerify(
        Guid verifierUserId,
        bool approved,
        string? note,
        DateTimeOffset utcNow,
        out string error)
    {
        if (Status is not (WorkTaskStatus.InReview or WorkTaskStatus.Completed))
        {
            error = "Only tasks in 'In Review' or 'Completed' status can be verified or approved.";
            return false;
        }

        if (!approved && string.IsNullOrWhiteSpace(note))
        {
            error = "A reason or feedback note is required when rejecting verification.";
            return false;
        }

        var trimmedNote = string.IsNullOrWhiteSpace(note) ? null : note.Trim();
        if (approved)
        {
            Status = WorkTaskStatus.Completed;
            IsVerified = true;
            VerifiedByUserId = verifierUserId;
            VerifiedAtUtc = utcNow;
            VerificationNote = trimmedNote;
            RejectionReason = null;
            HoldReason = null;
        }
        else
        {
            Status = WorkTaskStatus.Rejected;
            IsVerified = false;
            VerifiedByUserId = null;
            VerifiedAtUtc = null;
            VerificationNote = null;
            RejectionReason = trimmedNote;
            HoldReason = null;
        }

        UpdatedAtUtc = utcNow;
        error = string.Empty;
        return true;
    }

    public IReadOnlyList<WorkTaskStatus> GetAllowedNextStatuses() =>
        AllowedTransitions.TryGetValue(Status, out var targets) ? targets : [];
}

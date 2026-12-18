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
            [WorkTaskStatus.Pending] = [WorkTaskStatus.InProgress, WorkTaskStatus.InReview, WorkTaskStatus.Completed],
            [WorkTaskStatus.InProgress] = [WorkTaskStatus.Pending, WorkTaskStatus.InReview, WorkTaskStatus.Completed],
            [WorkTaskStatus.InReview] = [WorkTaskStatus.InProgress, WorkTaskStatus.Completed, WorkTaskStatus.Rejected],
            [WorkTaskStatus.Rejected] = [WorkTaskStatus.Pending, WorkTaskStatus.InProgress],
            [WorkTaskStatus.Completed] = [WorkTaskStatus.InReview, WorkTaskStatus.InProgress]
        };

    private WorkTask()
    {
    }

    public Guid Id { get; private set; }
    public Guid CompanyId { get; private set; }
    public Guid ProjectId { get; private set; }
    public Guid? AssignedToEmployeeId { get; private set; }
    public Guid? CreatedByUserId { get; private set; }
    public string Title { get; private set; } = string.Empty;
    public string? Description { get; private set; }
    public WorkTaskStatus Status { get; private set; }
    public PriorityLevel Priority { get; private set; }
    public DateOnly? DueDate { get; private set; }
    public string? RejectionReason { get; private set; }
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
        DateTimeOffset utcNow)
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

        task.UpdateDetails(title, description, priority, dueDate, assignedToEmployeeId, utcNow);
        return task;
    }

    public void UpdateDetails(
        string title,
        string? description,
        PriorityLevel priority,
        DateOnly? dueDate,
        Guid? assignedToEmployeeId,
        DateTimeOffset utcNow)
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
        UpdatedAtUtc = utcNow;
        error = string.Empty;
        return true;
    }

    public IReadOnlyList<WorkTaskStatus> GetAllowedNextStatuses() =>
        AllowedTransitions.TryGetValue(Status, out var targets) ? targets : [];
}

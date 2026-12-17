using WorkForceHub.Domain.Enums;

namespace WorkForceHub.Domain.Entities;

/// <summary>
/// Trackable project deliverable milestone with optional client approval and feedback.
/// </summary>
public sealed class Milestone
{
    private Milestone()
    {
    }

    public Guid Id { get; private set; }
    public Guid ProjectId { get; private set; }
    public string Name { get; private set; } = string.Empty;
    public string? Description { get; private set; }
    public DateOnly? DueDate { get; private set; }
    public MilestoneStatus Status { get; private set; }
    public DateTimeOffset? CompletedAtUtc { get; private set; }
    public bool ClientApproved { get; private set; }
    public string? ClientFeedback { get; private set; }
    public DateTimeOffset? ClientReviewedAtUtc { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public static Milestone Create(
        Guid projectId,
        string name,
        string? description,
        DateOnly? dueDate,
        DateTimeOffset utcNow)
    {
        if (projectId == Guid.Empty)
        {
            throw new ArgumentException("ProjectId is required.", nameof(projectId));
        }

        if (string.IsNullOrWhiteSpace(name))
        {
            throw new ArgumentException("Milestone name is required.", nameof(name));
        }

        return new Milestone
        {
            Id = Guid.CreateVersion7(),
            ProjectId = projectId,
            Name = name.Trim(),
            Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim(),
            DueDate = dueDate,
            Status = MilestoneStatus.Pending,
            CreatedAtUtc = utcNow,
            UpdatedAtUtc = utcNow
        };
    }

    public void Update(
        string name,
        string? description,
        DateOnly? dueDate,
        MilestoneStatus status,
        DateTimeOffset utcNow)
    {
        if (string.IsNullOrWhiteSpace(name))
        {
            throw new ArgumentException("Milestone name is required.", nameof(name));
        }

        Name = name.Trim();
        Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
        DueDate = dueDate;
        Status = status;
        CompletedAtUtc = status == MilestoneStatus.Completed
            ? CompletedAtUtc ?? utcNow
            : null;
        UpdatedAtUtc = utcNow;
    }

    public void SubmitClientReview(bool approved, string? feedback, DateTimeOffset utcNow)
    {
        ClientApproved = approved;
        ClientFeedback = string.IsNullOrWhiteSpace(feedback) ? null : feedback.Trim();
        ClientReviewedAtUtc = utcNow;
        UpdatedAtUtc = utcNow;
    }
}

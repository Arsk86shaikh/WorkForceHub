namespace WorkForceHub.Domain.Entities;

/// <summary>
/// Project-scoped work list (phase/package) that groups multiple tasks under one project.
/// </summary>
public sealed class WorkList
{
    private WorkList()
    {
    }

    public Guid Id { get; private set; }
    public Guid CompanyId { get; private set; }
    public Guid ProjectId { get; private set; }
    public string Name { get; private set; } = string.Empty;
    public string? Description { get; private set; }
    public Guid? CreatedByUserId { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public static WorkList Create(
        Guid companyId,
        Guid projectId,
        string name,
        string? description,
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

        var workList = new WorkList
        {
            Id = Guid.CreateVersion7(),
            CompanyId = companyId,
            ProjectId = projectId,
            CreatedByUserId = createdByUserId,
            CreatedAtUtc = utcNow
        };

        workList.UpdateDetails(name, description, utcNow);
        return workList;
    }

    public void UpdateDetails(string name, string? description, DateTimeOffset utcNow)
    {
        if (string.IsNullOrWhiteSpace(name))
        {
            throw new ArgumentException("Work list name is required.", nameof(name));
        }

        Name = name.Trim();
        Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
        UpdatedAtUtc = utcNow;
    }
}

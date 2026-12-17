using WorkForceHub.Domain.Enums;

namespace WorkForceHub.Domain.Entities;

/// <summary>
/// Authorized employee membership within a construction project.
/// </summary>
public sealed class ProjectMember
{
    private ProjectMember()
    {
    }

    public Guid Id { get; private set; }
    public Guid ProjectId { get; private set; }
    public Guid EmployeeId { get; private set; }
    public ProjectMemberRole ProjectRole { get; private set; }
    public DateTimeOffset JoinedAtUtc { get; private set; }
    public DateTimeOffset? LeftAtUtc { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public bool IsActive => !LeftAtUtc.HasValue;

    public static ProjectMember Create(
        Guid projectId,
        Guid employeeId,
        ProjectMemberRole projectRole,
        DateTimeOffset utcNow)
    {
        if (projectId == Guid.Empty)
        {
            throw new ArgumentException("ProjectId is required.", nameof(projectId));
        }

        if (employeeId == Guid.Empty)
        {
            throw new ArgumentException("EmployeeId is required.", nameof(employeeId));
        }

        return new ProjectMember
        {
            Id = Guid.CreateVersion7(),
            ProjectId = projectId,
            EmployeeId = employeeId,
            ProjectRole = projectRole,
            JoinedAtUtc = utcNow,
            CreatedAtUtc = utcNow,
            UpdatedAtUtc = utcNow
        };
    }

    public void Remove(DateTimeOffset utcNow)
    {
        if (LeftAtUtc.HasValue)
        {
            return;
        }

        LeftAtUtc = utcNow;
        UpdatedAtUtc = utcNow;
    }
}

using WorkForceHub.Domain.Enums;

namespace WorkForceHub.Domain.Entities;

/// <summary>
/// Construction project package with validated lifecycle status transitions and resource membership.
/// </summary>
public sealed class Project
{
    private Project()
    {
    }

    public Guid Id { get; private set; }
    public Guid CompanyId { get; private set; }
    public Guid? DepartmentId { get; private set; }
    public Guid? ClientId { get; private set; }
    public Guid? ManagerEmployeeId { get; private set; }
    public string ProjectCode { get; private set; } = string.Empty;
    public string Name { get; private set; } = string.Empty;
    public string? Description { get; private set; }
    public string? Location { get; private set; }
    public DateOnly? StartDate { get; private set; }
    public DateOnly? EndDate { get; private set; }
    public ProjectStatus Status { get; private set; }
    public PriorityLevel Priority { get; private set; }
    public decimal Budget { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public static Project Create(
        Guid companyId,
        string projectCode,
        string name,
        string? description,
        string? location,
        Guid? clientId,
        Guid? managerEmployeeId,
        DateOnly? startDate,
        DateOnly? endDate,
        PriorityLevel priority,
        decimal budget,
        DateTimeOffset utcNow,
        Guid? departmentId = null)
    {
        if (companyId == Guid.Empty)
        {
            throw new ArgumentException("CompanyId is required.", nameof(companyId));
        }

        var project = new Project
        {
            Id = Guid.CreateVersion7(),
            CompanyId = companyId,
            Status = ProjectStatus.Planning,
            CreatedAtUtc = utcNow
        };
        project.UpdateDetails(
            projectCode,
            name,
            description,
            location,
            clientId,
            managerEmployeeId,
            startDate,
            endDate,
            priority,
            budget,
            utcNow,
            departmentId);
        return project;
    }

    public void UpdateDetails(
        string projectCode,
        string name,
        string? description,
        string? location,
        Guid? clientId,
        Guid? managerEmployeeId,
        DateOnly? startDate,
        DateOnly? endDate,
        PriorityLevel priority,
        decimal budget,
        DateTimeOffset utcNow,
        Guid? departmentId = null)
    {
        if (string.IsNullOrWhiteSpace(projectCode))
        {
            throw new ArgumentException("Project code is required.", nameof(projectCode));
        }

        if (string.IsNullOrWhiteSpace(name))
        {
            throw new ArgumentException("Project name is required.", nameof(name));
        }

        if (startDate.HasValue && endDate.HasValue && endDate.Value < startDate.Value)
        {
            throw new ArgumentException("Project end date cannot precede start date.", nameof(endDate));
        }

        if (budget < 0)
        {
            throw new ArgumentOutOfRangeException(nameof(budget), "Project budget cannot be negative.");
        }

        ProjectCode = projectCode.Trim().ToUpperInvariant();
        Name = name.Trim();
        Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
        Location = string.IsNullOrWhiteSpace(location) ? null : location.Trim();
        DepartmentId = departmentId;
        ClientId = clientId;
        ManagerEmployeeId = managerEmployeeId;
        StartDate = startDate;
        EndDate = endDate;
        Priority = priority;
        Budget = decimal.Round(budget, 2, MidpointRounding.AwayFromZero);
        UpdatedAtUtc = utcNow;
    }

    public static IReadOnlyList<ProjectStatus> GetAllowedNextStatuses(ProjectStatus current) => current switch
    {
        ProjectStatus.Planning => [ProjectStatus.Active, ProjectStatus.OnHold, ProjectStatus.Cancelled, ProjectStatus.Archived],
        ProjectStatus.Active => [ProjectStatus.OnHold, ProjectStatus.Completed, ProjectStatus.Cancelled],
        ProjectStatus.OnHold => [ProjectStatus.Active, ProjectStatus.Cancelled, ProjectStatus.Archived],
        ProjectStatus.Completed => [ProjectStatus.Archived],
        ProjectStatus.Cancelled => [ProjectStatus.Archived],
        ProjectStatus.Archived => [],
        _ => []
    };

    public bool CanTransitionTo(ProjectStatus nextStatus) =>
        nextStatus == Status || GetAllowedNextStatuses(Status).Contains(nextStatus);

    public void TransitionStatus(ProjectStatus nextStatus, DateTimeOffset utcNow)
    {
        if (!CanTransitionTo(nextStatus))
        {
            throw new InvalidOperationException(
                $"Cannot transition project from {Status} to {nextStatus}.");
        }

        Status = nextStatus;
        UpdatedAtUtc = utcNow;
    }
}

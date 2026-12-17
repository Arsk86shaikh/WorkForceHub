namespace WorkForceHub.Domain.Entities;

/// <summary>
/// Operational crew or team within a company with an optional department and team lead.
/// </summary>
public sealed class Team
{
    private Team()
    {
    }

    public Guid Id { get; private set; }
    public Guid CompanyId { get; private set; }
    public Guid? DepartmentId { get; private set; }
    public Guid? TeamLeadEmployeeId { get; private set; }
    public string Name { get; private set; } = string.Empty;
    public string? Description { get; private set; }
    public bool IsActive { get; private set; } = true;
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public static Team Create(
        Guid companyId,
        string name,
        Guid? departmentId,
        Guid? teamLeadEmployeeId,
        string? description,
        DateTimeOffset utcNow)
    {
        if (companyId == Guid.Empty)
        {
            throw new ArgumentException("CompanyId is required.", nameof(companyId));
        }

        var team = new Team
        {
            Id = Guid.CreateVersion7(),
            CompanyId = companyId,
            IsActive = true,
            CreatedAtUtc = utcNow
        };
        team.Update(name, departmentId, teamLeadEmployeeId, description, utcNow);
        return team;
    }

    public void Update(
        string name,
        Guid? departmentId,
        Guid? teamLeadEmployeeId,
        string? description,
        DateTimeOffset utcNow)
    {
        if (string.IsNullOrWhiteSpace(name))
        {
            throw new ArgumentException("Team name is required.", nameof(name));
        }

        Name = name.Trim();
        DepartmentId = departmentId;
        TeamLeadEmployeeId = teamLeadEmployeeId;
        Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
        UpdatedAtUtc = utcNow;
    }

    public void SetActive(bool isActive, DateTimeOffset utcNow)
    {
        IsActive = isActive;
        UpdatedAtUtc = utcNow;
    }
}

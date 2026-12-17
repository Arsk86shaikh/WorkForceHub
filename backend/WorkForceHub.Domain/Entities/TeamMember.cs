namespace WorkForceHub.Domain.Entities;

/// <summary>
/// Time-bounded assignment of an employee to a team while retaining historical start/end dates.
/// </summary>
public sealed class TeamMember
{
    private TeamMember()
    {
    }

    public Guid Id { get; private set; }
    public Guid TeamId { get; private set; }
    public Guid EmployeeId { get; private set; }
    public string RoleInTeam { get; private set; } = "Member";
    public DateOnly StartDate { get; private set; }
    public DateOnly? EndDate { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public static TeamMember Create(
        Guid teamId,
        Guid employeeId,
        string? roleInTeam,
        DateOnly startDate,
        DateOnly? endDate,
        DateTimeOffset utcNow)
    {
        if (teamId == Guid.Empty)
        {
            throw new ArgumentException("TeamId is required.", nameof(teamId));
        }

        if (employeeId == Guid.Empty)
        {
            throw new ArgumentException("EmployeeId is required.", nameof(employeeId));
        }

        if (endDate.HasValue && endDate.Value < startDate)
        {
            throw new ArgumentException("End date cannot precede start date.", nameof(endDate));
        }

        return new TeamMember
        {
            Id = Guid.CreateVersion7(),
            TeamId = teamId,
            EmployeeId = employeeId,
            RoleInTeam = string.IsNullOrWhiteSpace(roleInTeam) ? "Member" : roleInTeam.Trim(),
            StartDate = startDate,
            EndDate = endDate,
            CreatedAtUtc = utcNow,
            UpdatedAtUtc = utcNow
        };
    }

    public bool IsActiveOn(DateOnly referenceDate) =>
        StartDate <= referenceDate && (!EndDate.HasValue || EndDate.Value >= referenceDate);

    public bool Overlaps(DateOnly otherStart, DateOnly? otherEnd) =>
        (!EndDate.HasValue || EndDate.Value >= otherStart) &&
        (!otherEnd.HasValue || StartDate <= otherEnd.Value);

    public void EndMembership(DateOnly endDate, DateTimeOffset utcNow)
    {
        if (endDate < StartDate)
        {
            throw new ArgumentException("End date cannot precede start date.", nameof(endDate));
        }

        EndDate = endDate;
        UpdatedAtUtc = utcNow;
    }
}

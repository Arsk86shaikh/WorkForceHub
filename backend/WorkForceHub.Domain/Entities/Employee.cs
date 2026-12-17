using WorkForceHub.Domain.Enums;

namespace WorkForceHub.Domain.Entities;

/// <summary>
/// Construction workforce personnel profile. Historical records are retained on deactivation.
/// </summary>
public sealed class Employee
{
    private Employee()
    {
    }

    public Guid Id { get; private set; }
    public Guid CompanyId { get; private set; }
    public Guid? UserId { get; private set; }
    public Guid? DepartmentId { get; private set; }
    public Guid? ManagerEmployeeId { get; private set; }
    public string EmployeeCode { get; private set; } = string.Empty;
    public string FullName { get; private set; } = string.Empty;
    public string Email { get; private set; } = string.Empty;
    public string? Phone { get; private set; }
    public string Designation { get; private set; } = string.Empty;
    public string? WorkLocation { get; private set; }
    public string Skills { get; private set; } = string.Empty;
    public EmploymentStatus EmploymentStatus { get; private set; }
    public AvailabilityStatus Availability { get; private set; }
    public DateTimeOffset HiredAtUtc { get; private set; }
    public DateTimeOffset? DeactivatedAtUtc { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public static Employee Create(
        Guid companyId,
        string employeeCode,
        string fullName,
        string email,
        string? phone,
        Guid? departmentId,
        Guid? managerEmployeeId,
        Guid? userId,
        string designation,
        string? workLocation,
        IEnumerable<string>? skills,
        AvailabilityStatus availability,
        DateTimeOffset utcNow)
    {
        if (companyId == Guid.Empty)
        {
            throw new ArgumentException("CompanyId is required.", nameof(companyId));
        }

        var id = Guid.CreateVersion7();
        if (managerEmployeeId == id)
        {
            throw new ArgumentException("An employee cannot report to themselves.", nameof(managerEmployeeId));
        }

        var employee = new Employee
        {
            Id = id,
            CompanyId = companyId,
            EmploymentStatus = EmploymentStatus.Active,
            HiredAtUtc = utcNow,
            CreatedAtUtc = utcNow
        };

        employee.UpdateProfile(
            employeeCode,
            fullName,
            email,
            phone,
            departmentId,
            managerEmployeeId,
            userId,
            designation,
            workLocation,
            skills,
            availability,
            utcNow);

        return employee;
    }

    public void UpdateProfile(
        string employeeCode,
        string fullName,
        string email,
        string? phone,
        Guid? departmentId,
        Guid? managerEmployeeId,
        Guid? userId,
        string designation,
        string? workLocation,
        IEnumerable<string>? skills,
        AvailabilityStatus availability,
        DateTimeOffset utcNow)
    {
        if (string.IsNullOrWhiteSpace(employeeCode))
        {
            throw new ArgumentException("Employee code is required.", nameof(employeeCode));
        }

        if (string.IsNullOrWhiteSpace(fullName))
        {
            throw new ArgumentException("Full name is required.", nameof(fullName));
        }

        if (string.IsNullOrWhiteSpace(email))
        {
            throw new ArgumentException("Email is required.", nameof(email));
        }

        if (string.IsNullOrWhiteSpace(designation))
        {
            throw new ArgumentException("Designation is required.", nameof(designation));
        }

        if (managerEmployeeId == Id)
        {
            throw new ArgumentException("An employee cannot report to themselves.", nameof(managerEmployeeId));
        }

        EmployeeCode = employeeCode.Trim().ToUpperInvariant();
        FullName = fullName.Trim();
        Email = email.Trim().ToLowerInvariant();
        Phone = string.IsNullOrWhiteSpace(phone) ? null : phone.Trim();
        DepartmentId = departmentId;
        ManagerEmployeeId = managerEmployeeId;
        UserId = userId;
        Designation = designation.Trim();
        WorkLocation = string.IsNullOrWhiteSpace(workLocation) ? null : workLocation.Trim();
        Skills = NormalizeSkills(skills);
        Availability = EmploymentStatus == EmploymentStatus.Inactive
            ? AvailabilityStatus.Unavailable
            : availability;
        UpdatedAtUtc = utcNow;
    }

    public void Deactivate(DateTimeOffset utcNow)
    {
        if (EmploymentStatus == EmploymentStatus.Inactive)
        {
            return;
        }

        EmploymentStatus = EmploymentStatus.Inactive;
        Availability = AvailabilityStatus.Unavailable;
        DeactivatedAtUtc = utcNow;
        UpdatedAtUtc = utcNow;
    }

    public void Activate(AvailabilityStatus availability, DateTimeOffset utcNow)
    {
        EmploymentStatus = EmploymentStatus.Active;
        Availability = availability == AvailabilityStatus.Unavailable
            ? AvailabilityStatus.Available
            : availability;
        DeactivatedAtUtc = null;
        UpdatedAtUtc = utcNow;
    }

    public IReadOnlyList<string> GetSkillList() =>
        string.IsNullOrWhiteSpace(Skills)
            ? []
            : Skills.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

    private static string NormalizeSkills(IEnumerable<string>? skills)
    {
        if (skills is null)
        {
            return string.Empty;
        }

        var normalized = skills
            .Select(s => s.Trim())
            .Where(s => !string.IsNullOrWhiteSpace(s))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Take(15);

        return string.Join(", ", normalized);
    }
}

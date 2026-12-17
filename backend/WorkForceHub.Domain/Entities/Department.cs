namespace WorkForceHub.Domain.Entities;

/// <summary>
/// Organizational division within a company (e.g., Civil Engineering, Electrical Grid).
/// </summary>
public sealed class Department
{
    private Department()
    {
    }

    public Guid Id { get; private set; }
    public Guid CompanyId { get; private set; }
    public string Code { get; private set; } = string.Empty;
    public string Name { get; private set; } = string.Empty;
    public string? Description { get; private set; }
    public bool IsActive { get; private set; } = true;
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public static Department Create(
        Guid companyId,
        string code,
        string name,
        string? description,
        DateTimeOffset utcNow)
    {
        if (companyId == Guid.Empty)
        {
            throw new ArgumentException("CompanyId is required.", nameof(companyId));
        }

        var dept = new Department
        {
            Id = Guid.CreateVersion7(),
            CompanyId = companyId,
            IsActive = true,
            CreatedAtUtc = utcNow
        };
        dept.Update(code, name, description, utcNow);
        return dept;
    }

    public void Update(string code, string name, string? description, DateTimeOffset utcNow)
    {
        if (string.IsNullOrWhiteSpace(code))
        {
            throw new ArgumentException("Department code is required.", nameof(code));
        }

        if (string.IsNullOrWhiteSpace(name))
        {
            throw new ArgumentException("Department name is required.", nameof(name));
        }

        Code = code.Trim().ToUpperInvariant();
        Name = name.Trim();
        Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
        UpdatedAtUtc = utcNow;
    }

    public void SetActive(bool isActive, DateTimeOffset utcNow)
    {
        IsActive = isActive;
        UpdatedAtUtc = utcNow;
    }
}

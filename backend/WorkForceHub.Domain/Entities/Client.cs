using WorkForceHub.Domain.Enums;

namespace WorkForceHub.Domain.Entities;

/// <summary>
/// External client organization owning one or more construction projects.
/// </summary>
public sealed class Client
{
    private Client()
    {
    }

    public Guid Id { get; private set; }
    public Guid CompanyId { get; private set; }
    public string Name { get; private set; } = string.Empty;
    public string? ContactName { get; private set; }
    public string? ContactEmail { get; private set; }
    public string? ContactPhone { get; private set; }
    public string? Notes { get; private set; }
    public ClientStatus Status { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public static Client Create(
        Guid companyId,
        string name,
        string? contactName,
        string? contactEmail,
        string? contactPhone,
        string? notes,
        DateTimeOffset utcNow)
    {
        if (companyId == Guid.Empty)
        {
            throw new ArgumentException("CompanyId is required.", nameof(companyId));
        }

        var client = new Client
        {
            Id = Guid.CreateVersion7(),
            CompanyId = companyId,
            Status = ClientStatus.Active,
            CreatedAtUtc = utcNow
        };
        client.Update(name, contactName, contactEmail, contactPhone, notes, utcNow);
        return client;
    }

    public void Update(
        string name,
        string? contactName,
        string? contactEmail,
        string? contactPhone,
        string? notes,
        DateTimeOffset utcNow)
    {
        if (string.IsNullOrWhiteSpace(name))
        {
            throw new ArgumentException("Client name is required.", nameof(name));
        }

        Name = name.Trim();
        ContactName = string.IsNullOrWhiteSpace(contactName) ? null : contactName.Trim();
        ContactEmail = string.IsNullOrWhiteSpace(contactEmail) ? null : contactEmail.Trim().ToLowerInvariant();
        ContactPhone = string.IsNullOrWhiteSpace(contactPhone) ? null : contactPhone.Trim();
        Notes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
        UpdatedAtUtc = utcNow;
    }

    public void SetStatus(ClientStatus status, DateTimeOffset utcNow)
    {
        Status = status;
        UpdatedAtUtc = utcNow;
    }
}

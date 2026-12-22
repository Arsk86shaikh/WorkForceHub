namespace WorkForceHub.Domain.Entities;

/// <summary>
/// Tenant company profile, operational defaults, and regional governance settings.
/// </summary>
public sealed class Company
{
    private Company()
    {
    }

    public Guid Id { get; private set; }
    public string Name { get; private set; } = string.Empty;
    public string? RegistrationDetails { get; private set; }
    public string Timezone { get; private set; } = "Asia/Kolkata";
    public string Currency { get; private set; } = "INR";
    public string? PrimaryLocation { get; private set; }
    public string? ContactEmail { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public static Company Create(
        string name,
        string? registrationDetails,
        string timezone,
        string currency,
        string? primaryLocation,
        string? contactEmail,
        DateTimeOffset utcNow)
    {
        var company = new Company
        {
            Id = Guid.CreateVersion7(),
            CreatedAtUtc = utcNow
        };
        company.UpdateProfile(name, registrationDetails, timezone, currency, primaryLocation, contactEmail, utcNow);
        return company;
    }

    public void UpdateProfile(
        string name,
        string? registrationDetails,
        string timezone,
        string currency,
        string? primaryLocation,
        string? contactEmail,
        DateTimeOffset utcNow)
    {
        if (string.IsNullOrWhiteSpace(name))
        {
            throw new ArgumentException("Company name is required.", nameof(name));
        }

        if (string.IsNullOrWhiteSpace(timezone))
        {
            throw new ArgumentException("Timezone is required.", nameof(timezone));
        }

        if (string.IsNullOrWhiteSpace(currency))
        {
            throw new ArgumentException("Currency is required.", nameof(currency));
        }

        Name = name.Trim();
        RegistrationDetails = string.IsNullOrWhiteSpace(registrationDetails) ? null : registrationDetails.Trim();
        Timezone = timezone.Trim();
        Currency = currency.Trim().ToUpperInvariant();
        PrimaryLocation = string.IsNullOrWhiteSpace(primaryLocation) ? null : primaryLocation.Trim();
        ContactEmail = string.IsNullOrWhiteSpace(contactEmail) ? null : contactEmail.Trim().ToLowerInvariant();
        UpdatedAtUtc = utcNow;
    }
}

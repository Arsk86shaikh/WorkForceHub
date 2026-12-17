namespace WorkForceHub.Domain.Entities;

/// <summary>
/// Maps a Client-role Identity account to a client organization for scoped portal visibility.
/// </summary>
public sealed class ClientUser
{
    private ClientUser()
    {
    }

    public Guid Id { get; private set; }
    public Guid ClientId { get; private set; }
    public Guid UserId { get; private set; }
    public bool IsActive { get; private set; } = true;
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public static ClientUser Create(Guid clientId, Guid userId, DateTimeOffset utcNow)
    {
        if (clientId == Guid.Empty)
        {
            throw new ArgumentException("ClientId is required.", nameof(clientId));
        }

        if (userId == Guid.Empty)
        {
            throw new ArgumentException("UserId is required.", nameof(userId));
        }

        return new ClientUser
        {
            Id = Guid.CreateVersion7(),
            ClientId = clientId,
            UserId = userId,
            IsActive = true,
            CreatedAtUtc = utcNow,
            UpdatedAtUtc = utcNow
        };
    }

    public void SetActive(bool isActive, DateTimeOffset utcNow)
    {
        IsActive = isActive;
        UpdatedAtUtc = utcNow;
    }
}

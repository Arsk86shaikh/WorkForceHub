using System.ComponentModel.DataAnnotations;
using WorkForceHub.Domain.Enums;

namespace WorkForceHub.Application.Features.Clients;

public sealed record ClientUserDto(
    Guid Id,
    Guid ClientId,
    Guid UserId,
    string FullName,
    string Email,
    bool IsActive,
    DateTimeOffset CreatedAtUtc);

public sealed record ClientDto(
    Guid Id,
    Guid CompanyId,
    string Name,
    string? ContactName,
    string? ContactEmail,
    string? ContactPhone,
    string? Notes,
    ClientStatus Status,
    int ProjectCount,
    IReadOnlyList<ClientUserDto> LinkedUsers,
    DateTimeOffset UpdatedAtUtc);

public sealed record CreateClientRequest
{
    [Required]
    [StringLength(150, MinimumLength = 2)]
    public string Name { get; init; } = string.Empty;

    [StringLength(120)]
    public string? ContactName { get; init; }

    [EmailAddress]
    [StringLength(256)]
    public string? ContactEmail { get; init; }

    [StringLength(40)]
    public string? ContactPhone { get; init; }

    [StringLength(400)]
    public string? Notes { get; init; }
}

public sealed record UpdateClientRequest
{
    [Required]
    [StringLength(150, MinimumLength = 2)]
    public string Name { get; init; } = string.Empty;

    [StringLength(120)]
    public string? ContactName { get; init; }

    [EmailAddress]
    [StringLength(256)]
    public string? ContactEmail { get; init; }

    [StringLength(40)]
    public string? ContactPhone { get; init; }

    [StringLength(400)]
    public string? Notes { get; init; }
}

public sealed record UpdateClientStatusRequest
{
    [Required]
    public ClientStatus Status { get; init; }
}

public sealed record LinkClientUserRequest
{
    [Required]
    public Guid UserId { get; init; }
}

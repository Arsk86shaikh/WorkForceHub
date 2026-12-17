using WorkForceHub.Application.Common;

namespace WorkForceHub.Application.Features.Clients;

public interface IClientService
{
    Task<IReadOnlyList<ClientDto>> ListAsync(bool includeInactive, CancellationToken cancellationToken);
    Task<Result<ClientDto>> CreateAsync(CreateClientRequest request, CancellationToken cancellationToken);
    Task<Result<ClientDto>> UpdateAsync(Guid id, UpdateClientRequest request, CancellationToken cancellationToken);
    Task<Result<ClientDto>> UpdateStatusAsync(Guid id, UpdateClientStatusRequest request, CancellationToken cancellationToken);
    Task<Result<ClientUserDto>> LinkUserAsync(Guid clientId, LinkClientUserRequest request, CancellationToken cancellationToken);
    Task<Result> UnlinkUserAsync(Guid clientId, Guid userId, CancellationToken cancellationToken);
}

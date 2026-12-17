using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using WorkForceHub.Application.Common;
using WorkForceHub.Application.Features.Clients;
using WorkForceHub.Domain.Entities;
using WorkForceHub.Domain.Enums;
using WorkForceHub.Infrastructure.Identity;
using WorkForceHub.Infrastructure.Persistence;

namespace WorkForceHub.Infrastructure.Services;

public sealed class ClientService(
    ApplicationDbContext dbContext,
    UserManager<ApplicationUser> userManager,
    ILogger<ClientService> logger) : IClientService
{
    public async Task<IReadOnlyList<ClientDto>> ListAsync(
        bool includeInactive,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);

        var query = dbContext.Clients
            .AsNoTracking()
            .Where(c => c.CompanyId == company.Id);

        if (!includeInactive)
        {
            query = query.Where(c => c.Status == ClientStatus.Active);
        }

        var clients = await query
            .OrderBy(c => c.Name)
            .ToListAsync(cancellationToken);

        return await MapClientsAsync(clients, cancellationToken);
    }

    public async Task<Result<ClientDto>> CreateAsync(
        CreateClientRequest request,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);

        Client client;
        try
        {
            client = Client.Create(
                company.Id,
                request.Name,
                request.ContactName,
                request.ContactEmail,
                request.ContactPhone,
                request.Notes,
                DateTimeOffset.UtcNow);
        }
        catch (ArgumentException ex)
        {
            return Result<ClientDto>.Validation(ex.Message);
        }

        dbContext.Clients.Add(client);
        await dbContext.SaveChangesAsync(cancellationToken);
        logger.LogInformation("Created client {ClientId} ({Name}).", client.Id, client.Name);

        var mapped = await MapClientsAsync([client], cancellationToken);
        return Result<ClientDto>.Success(mapped[0]);
    }

    public async Task<Result<ClientDto>> UpdateAsync(
        Guid id,
        UpdateClientRequest request,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var client = await dbContext.Clients
            .SingleOrDefaultAsync(c => c.Id == id && c.CompanyId == company.Id, cancellationToken);

        if (client is null)
        {
            return Result<ClientDto>.NotFound("Client not found.");
        }

        try
        {
            client.Update(
                request.Name,
                request.ContactName,
                request.ContactEmail,
                request.ContactPhone,
                request.Notes,
                DateTimeOffset.UtcNow);
        }
        catch (ArgumentException ex)
        {
            return Result<ClientDto>.Validation(ex.Message);
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        var mapped = await MapClientsAsync([client], cancellationToken);
        return Result<ClientDto>.Success(mapped[0]);
    }

    public async Task<Result<ClientDto>> UpdateStatusAsync(
        Guid id,
        UpdateClientStatusRequest request,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var client = await dbContext.Clients
            .SingleOrDefaultAsync(c => c.Id == id && c.CompanyId == company.Id, cancellationToken);

        if (client is null)
        {
            return Result<ClientDto>.NotFound("Client not found.");
        }

        client.SetStatus(request.Status, DateTimeOffset.UtcNow);
        await dbContext.SaveChangesAsync(cancellationToken);

        var mapped = await MapClientsAsync([client], cancellationToken);
        return Result<ClientDto>.Success(mapped[0]);
    }

    public async Task<Result<ClientUserDto>> LinkUserAsync(
        Guid clientId,
        LinkClientUserRequest request,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var clientExists = await dbContext.Clients
            .AsNoTracking()
            .AnyAsync(c => c.Id == clientId && c.CompanyId == company.Id, cancellationToken);

        if (!clientExists)
        {
            return Result<ClientUserDto>.NotFound("Client not found.");
        }

        var user = await userManager.FindByIdAsync(request.UserId.ToString());
        if (user is null)
        {
            return Result<ClientUserDto>.Validation("Selected user account does not exist.");
        }

        var roles = await userManager.GetRolesAsync(user);
        if (!roles.Contains(AppRoles.Client, StringComparer.Ordinal))
        {
            return Result<ClientUserDto>.Validation(
                "Only user accounts with the Client role can be linked to client organizations.");
        }

        var activeOtherClient = await dbContext.ClientUsers
            .AsNoTracking()
            .AnyAsync(cu => cu.UserId == user.Id && cu.IsActive && cu.ClientId != clientId, cancellationToken);

        if (activeOtherClient)
        {
            return Result<ClientUserDto>.Conflict(
                "This user account is already linked to another active client organization.");
        }

        var now = DateTimeOffset.UtcNow;
        var existingMapping = await dbContext.ClientUsers
            .SingleOrDefaultAsync(cu => cu.ClientId == clientId && cu.UserId == user.Id, cancellationToken);

        if (existingMapping is not null)
        {
            if (existingMapping.IsActive)
            {
                return Result<ClientUserDto>.Conflict("This client user is already linked to this client.");
            }

            existingMapping.SetActive(true, now);
            await dbContext.SaveChangesAsync(cancellationToken);
            return Result<ClientUserDto>.Success(ToUserDto(existingMapping, user));
        }

        var link = ClientUser.Create(clientId, user.Id, now);
        dbContext.ClientUsers.Add(link);
        await dbContext.SaveChangesAsync(cancellationToken);

        logger.LogInformation("Linked Client UserId {UserId} to Client {ClientId}.", user.Id, clientId);
        return Result<ClientUserDto>.Success(ToUserDto(link, user));
    }

    public async Task<Result> UnlinkUserAsync(
        Guid clientId,
        Guid userId,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var clientExists = await dbContext.Clients
            .AsNoTracking()
            .AnyAsync(c => c.Id == clientId && c.CompanyId == company.Id, cancellationToken);

        if (!clientExists)
        {
            return Result.NotFound("Client not found.");
        }

        var mapping = await dbContext.ClientUsers
            .SingleOrDefaultAsync(cu => cu.ClientId == clientId && cu.UserId == userId && cu.IsActive, cancellationToken);

        if (mapping is null)
        {
            return Result.NotFound("Active client user mapping not found.");
        }

        mapping.SetActive(false, DateTimeOffset.UtcNow);
        await dbContext.SaveChangesAsync(cancellationToken);
        return Result.Success();
    }

    private async Task<IReadOnlyList<ClientDto>> MapClientsAsync(
        IReadOnlyList<Client> clients,
        CancellationToken cancellationToken)
    {
        if (clients.Count == 0)
        {
            return [];
        }

        var clientIds = clients.Select(c => c.Id).ToArray();

        var projectCounts = await dbContext.Projects
            .AsNoTracking()
            .Where(p => p.ClientId.HasValue && clientIds.Contains(p.ClientId.Value))
            .GroupBy(p => p.ClientId!.Value)
            .Select(g => new { ClientId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.ClientId, x => x.Count, cancellationToken);

        var links = await dbContext.ClientUsers
            .AsNoTracking()
            .Where(cu => clientIds.Contains(cu.ClientId) && cu.IsActive)
            .ToListAsync(cancellationToken);

        var userIds = links.Select(l => l.UserId).Distinct().ToArray();
        var users = userIds.Length == 0
            ? new Dictionary<Guid, ApplicationUser>()
            : await dbContext.Users
                .AsNoTracking()
                .Where(u => userIds.Contains(u.Id))
                .ToDictionaryAsync(u => u.Id, cancellationToken);

        var linksByClient = links
            .GroupBy(l => l.ClientId)
            .ToDictionary(
                g => g.Key,
                g => g.Where(l => users.ContainsKey(l.UserId))
                    .Select(l => ToUserDto(l, users[l.UserId]))
                    .ToList());

        return clients.Select(c => new ClientDto(
            c.Id,
            c.CompanyId,
            c.Name,
            c.ContactName,
            c.ContactEmail,
            c.ContactPhone,
            c.Notes,
            c.Status,
            projectCounts.GetValueOrDefault(c.Id, 0),
            linksByClient.GetValueOrDefault(c.Id, []),
            c.UpdatedAtUtc)).ToList();
    }

    private static ClientUserDto ToUserDto(ClientUser link, ApplicationUser user) => new(
        link.Id,
        link.ClientId,
        link.UserId,
        user.FullName,
        user.Email ?? string.Empty,
        link.IsActive,
        link.CreatedAtUtc);
}

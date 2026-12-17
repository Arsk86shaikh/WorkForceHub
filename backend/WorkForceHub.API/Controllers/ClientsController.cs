using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using WorkForceHub.Application.Features.Clients;
using WorkForceHub.Domain.Enums;

namespace WorkForceHub.API.Controllers;

/// <summary>
/// Manages external client organizations and client-user portal mappings.
/// </summary>
[ApiController]
[Route("api/v1/clients")]
[Authorize(Roles = $"{AppRoles.CompanyAdmin},{AppRoles.ProjectManager}")]
public sealed class ClientsController(IClientService clientService) : ApiControllerBase
{
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<ClientDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<ClientDto>>> List(
        [FromQuery] bool includeInactive = false,
        CancellationToken cancellationToken = default)
    {
        return Ok(await clientService.ListAsync(includeInactive, cancellationToken));
    }

    [HttpPost]
    [ProducesResponseType<ClientDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<ClientDto>> Create(
        [FromBody] CreateClientRequest request,
        CancellationToken cancellationToken)
    {
        var result = await clientService.CreateAsync(request, cancellationToken);
        return ToActionResult(result, StatusCodes.Status201Created);
    }

    [HttpPut("{id:guid}")]
    [ProducesResponseType<ClientDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ClientDto>> Update(
        Guid id,
        [FromBody] UpdateClientRequest request,
        CancellationToken cancellationToken)
    {
        var result = await clientService.UpdateAsync(id, request, cancellationToken);
        return ToActionResult(result);
    }

    [HttpPatch("{id:guid}/status")]
    [ProducesResponseType<ClientDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ClientDto>> UpdateStatus(
        Guid id,
        [FromBody] UpdateClientStatusRequest request,
        CancellationToken cancellationToken)
    {
        var result = await clientService.UpdateStatusAsync(id, request, cancellationToken);
        return ToActionResult(result);
    }

    [HttpPost("{id:guid}/users")]
    [ProducesResponseType<ClientUserDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<ClientUserDto>> LinkUser(
        Guid id,
        [FromBody] LinkClientUserRequest request,
        CancellationToken cancellationToken)
    {
        var result = await clientService.LinkUserAsync(id, request, cancellationToken);
        return ToActionResult(result, StatusCodes.Status201Created);
    }

    [HttpDelete("{id:guid}/users/{userId:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> UnlinkUser(
        Guid id,
        Guid userId,
        CancellationToken cancellationToken)
    {
        var result = await clientService.UnlinkUserAsync(id, userId, cancellationToken);
        return result.IsFailure ? ToProblemResult(result) : NoContent();
    }
}

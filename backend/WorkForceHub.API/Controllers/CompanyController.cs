using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using WorkForceHub.Application.Features.Company;
using WorkForceHub.Domain.Enums;

namespace WorkForceHub.API.Controllers;

/// <summary>
/// Manages tenant company profile, timezone, and currency settings.
/// </summary>
[ApiController]
[Route("api/v1/company")]
public sealed class CompanyController(ICompanyService companyService) : ApiControllerBase
{
    private const string InternalCompanyRoles =
        $"{AppRoles.CompanyAdmin},{AppRoles.ProjectManager},{AppRoles.Supervisor},{AppRoles.Worker}";

    [HttpGet]
    [Authorize(Roles = InternalCompanyRoles)]
    [ProducesResponseType<CompanyProfileDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<CompanyProfileDto>> GetProfile(CancellationToken cancellationToken)
    {
        return Ok(await companyService.GetProfileAsync(cancellationToken));
    }

    [HttpPut]
    [Authorize(Roles = AppRoles.CompanyAdmin)]
    [ProducesResponseType<CompanyProfileDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<CompanyProfileDto>> UpdateProfile(
        [FromBody] UpdateCompanyProfileRequest request,
        CancellationToken cancellationToken)
    {
        var result = await companyService.UpdateProfileAsync(request, cancellationToken);
        return ToActionResult(result);
    }
}

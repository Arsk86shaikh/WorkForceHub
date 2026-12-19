using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using WorkForceHub.Application.Common;
using WorkForceHub.Application.Features.Employees;
using WorkForceHub.Domain.Enums;

namespace WorkForceHub.API.Controllers;

/// <summary>
/// Manages workforce employee directory records, skills, reporting managers, and soft-deactivation.
/// </summary>
[ApiController]
[Route("api/v1/employees")]
public sealed class EmployeesController(IEmployeeService employeeService) : ApiControllerBase
{
    private const string DirectoryReadRoles =
        $"{AppRoles.CompanyAdmin},{AppRoles.ProjectManager},{AppRoles.Supervisor}";

    private const string EmployeeWriteRoles =
        $"{AppRoles.CompanyAdmin},{AppRoles.ProjectManager}";

    [HttpGet]
    [Authorize(Roles = DirectoryReadRoles)]
    [ProducesResponseType<PagedResult<EmployeeDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<EmployeeDto>>> List(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] string? search = null,
        [FromQuery] Guid? departmentId = null,
        [FromQuery] EmploymentStatus? employmentStatus = null,
        [FromQuery] AvailabilityStatus? availability = null,
        [FromQuery] string? sortBy = "fullName",
        [FromQuery] string? sortDir = "asc",
        CancellationToken cancellationToken = default)
    {
        var query = new EmployeeQueryParams(
            page,
            pageSize,
            search,
            departmentId,
            employmentStatus,
            availability,
            sortBy,
            sortDir);

        return Ok(await employeeService.ListAsync(query, cancellationToken));
    }

    [HttpGet("hierarchy")]
    [Authorize(Roles = DirectoryReadRoles)]
    [ProducesResponseType<OrganizationHierarchyDto>(StatusCodes.Status200OK)]
    public async Task<ActionResult<OrganizationHierarchyDto>> GetHierarchy(CancellationToken cancellationToken = default)
    {
        return Ok(await employeeService.GetHierarchyAsync(cancellationToken));
    }

    [HttpGet("{id:guid}")]
    [Authorize(Roles = DirectoryReadRoles)]
    [ProducesResponseType<EmployeeDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<EmployeeDto>> GetById(Guid id, CancellationToken cancellationToken)
    {
        var result = await employeeService.GetByIdAsync(id, cancellationToken);
        return ToActionResult(result);
    }

    [HttpPost]
    [Authorize(Roles = EmployeeWriteRoles)]
    [ProducesResponseType<EmployeeDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<EmployeeDto>> Create(
        [FromBody] CreateEmployeeRequest request,
        CancellationToken cancellationToken)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue)
        {
            return Unauthorized();
        }

        var result = await employeeService.CreateAsync(request, userId.Value, GetCurrentUserRoles(), cancellationToken);
        return ToActionResult(result, StatusCodes.Status201Created);
    }

    [HttpPut("{id:guid}")]
    [Authorize(Roles = EmployeeWriteRoles)]
    [ProducesResponseType<EmployeeDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<EmployeeDto>> Update(
        Guid id,
        [FromBody] UpdateEmployeeRequest request,
        CancellationToken cancellationToken)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue)
        {
            return Unauthorized();
        }

        var result = await employeeService.UpdateAsync(id, request, userId.Value, GetCurrentUserRoles(), cancellationToken);
        return ToActionResult(result);
    }

    [HttpPost("sync-accounts")]
    [Authorize(Roles = EmployeeWriteRoles)]
    [ProducesResponseType<SyncAccountsResultDto>(StatusCodes.Status200OK)]
    public async Task<ActionResult<SyncAccountsResultDto>> SyncAccounts(CancellationToken cancellationToken)
    {
        var result = await employeeService.SyncAccountsAsync(cancellationToken);
        return ToActionResult(result);
    }

    [HttpPatch("{id:guid}/status")]
    [Authorize(Roles = AppRoles.CompanyAdmin)]
    [ProducesResponseType<EmployeeDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<EmployeeDto>> UpdateStatus(
        Guid id,
        [FromBody] UpdateEmployeeStatusRequest request,
        CancellationToken cancellationToken)
    {
        var result = await employeeService.UpdateStatusAsync(id, request, cancellationToken);
        return ToActionResult(result);
    }
}

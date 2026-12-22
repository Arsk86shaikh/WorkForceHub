using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using WorkForceHub.Application.Common;
using WorkForceHub.Application.Features.Projects;
using WorkForceHub.Domain.Enums;

namespace WorkForceHub.API.Controllers;

/// <summary>
/// Manages construction projects, resource-authorized membership rosters, milestones, and client reviews.
/// </summary>
[ApiController]
[Authorize]
[Route("api/v1/projects")]
public sealed class ProjectsController(IProjectService projectService) : ApiControllerBase
{
    private const string ProjectWriteRoles =
        $"{AppRoles.CompanyAdmin},{AppRoles.ProjectManager}";

    [HttpGet]
    [ProducesResponseType<PagedResult<ProjectSummaryDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<ProjectSummaryDto>>> List(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] string? search = null,
        [FromQuery] ProjectStatus? status = null,
        [FromQuery] PriorityLevel? priority = null,
        [FromQuery] Guid? clientId = null,
        [FromQuery] Guid? departmentId = null,
        [FromQuery] string? sortBy = "updatedAtUtc",
        [FromQuery] string? sortDir = "desc",
        CancellationToken cancellationToken = default)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue)
        {
            return Unauthorized();
        }

        var query = new ProjectQueryParams(
            page,
            pageSize,
            search,
            status,
            priority,
            clientId,
            departmentId,
            sortBy,
            sortDir);

        return Ok(await projectService.ListAsync(query, userId.Value, GetCurrentUserRoles(), cancellationToken));
    }

    [HttpGet("{id:guid}")]
    [ProducesResponseType<ProjectDetailDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ProjectDetailDto>> GetById(
        Guid id,
        CancellationToken cancellationToken)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue)
        {
            return Unauthorized();
        }

        var result = await projectService.GetByIdAsync(id, userId.Value, GetCurrentUserRoles(), cancellationToken);
        return ToActionResult(result);
    }

    [HttpPost]
    [Authorize(Roles = ProjectWriteRoles)]
    [ProducesResponseType<ProjectDetailDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<ProjectDetailDto>> Create(
        [FromBody] CreateProjectRequest request,
        CancellationToken cancellationToken)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue)
        {
            return Unauthorized();
        }

        var result = await projectService.CreateAsync(request, userId.Value, GetCurrentUserRoles(), cancellationToken);
        return ToActionResult(result, StatusCodes.Status201Created);
    }

    [HttpPut("{id:guid}")]
    [Authorize(Roles = ProjectWriteRoles)]
    [ProducesResponseType<ProjectDetailDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<ProjectDetailDto>> Update(
        Guid id,
        [FromBody] UpdateProjectRequest request,
        CancellationToken cancellationToken)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue)
        {
            return Unauthorized();
        }

        var result = await projectService.UpdateAsync(id, request, userId.Value, GetCurrentUserRoles(), cancellationToken);
        return ToActionResult(result);
    }

    [HttpPatch("{id:guid}/status")]
    [Authorize(Roles = ProjectWriteRoles)]
    [ProducesResponseType<ProjectSummaryDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ProjectSummaryDto>> TransitionStatus(
        Guid id,
        [FromBody] TransitionProjectStatusRequest request,
        CancellationToken cancellationToken)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue)
        {
            return Unauthorized();
        }

        var result = await projectService.TransitionStatusAsync(
            id,
            request,
            userId.Value,
            GetCurrentUserRoles(),
            cancellationToken);
        return ToActionResult(result);
    }

    [HttpPost("{id:guid}/members")]
    [Authorize(Roles = ProjectWriteRoles)]
    [ProducesResponseType<ProjectMemberDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<ProjectMemberDto>> AddMember(
        Guid id,
        [FromBody] AddProjectMemberRequest request,
        CancellationToken cancellationToken)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue)
        {
            return Unauthorized();
        }

        var result = await projectService.AddMemberAsync(
            id,
            request,
            userId.Value,
            GetCurrentUserRoles(),
            cancellationToken);
        return ToActionResult(result, StatusCodes.Status201Created);
    }

    [HttpDelete("{id:guid}/members/{memberId:guid}")]
    [Authorize(Roles = ProjectWriteRoles)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> RemoveMember(
        Guid id,
        Guid memberId,
        CancellationToken cancellationToken)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue)
        {
            return Unauthorized();
        }

        var result = await projectService.RemoveMemberAsync(
            id,
            memberId,
            userId.Value,
            GetCurrentUserRoles(),
            cancellationToken);
        return result.IsFailure ? ToProblemResult(result) : NoContent();
    }

    [HttpPost("{id:guid}/milestones")]
    [Authorize(Roles = ProjectWriteRoles)]
    [ProducesResponseType<MilestoneDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<MilestoneDto>> CreateMilestone(
        Guid id,
        [FromBody] CreateMilestoneRequest request,
        CancellationToken cancellationToken)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue)
        {
            return Unauthorized();
        }

        var result = await projectService.CreateMilestoneAsync(
            id,
            request,
            userId.Value,
            GetCurrentUserRoles(),
            cancellationToken);
        return ToActionResult(result, StatusCodes.Status201Created);
    }

    [HttpPatch("{id:guid}/milestones/{milestoneId:guid}")]
    [Authorize(Roles = ProjectWriteRoles)]
    [ProducesResponseType<MilestoneDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<MilestoneDto>> UpdateMilestone(
        Guid id,
        Guid milestoneId,
        [FromBody] UpdateMilestoneRequest request,
        CancellationToken cancellationToken)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue)
        {
            return Unauthorized();
        }

        var result = await projectService.UpdateMilestoneAsync(
            id,
            milestoneId,
            request,
            userId.Value,
            GetCurrentUserRoles(),
            cancellationToken);
        return ToActionResult(result);
    }

    [HttpPost("{id:guid}/milestones/{milestoneId:guid}/client-review")]
    [Authorize(Roles = AppRoles.Client)]
    [ProducesResponseType<MilestoneDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<MilestoneDto>> ReviewMilestoneByClient(
        Guid id,
        Guid milestoneId,
        [FromBody] ClientMilestoneReviewRequest request,
        CancellationToken cancellationToken)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue)
        {
            return Unauthorized();
        }

        var result = await projectService.ReviewMilestoneByClientAsync(
            id,
            milestoneId,
            request,
            userId.Value,
            cancellationToken);
        return ToActionResult(result);
    }
}

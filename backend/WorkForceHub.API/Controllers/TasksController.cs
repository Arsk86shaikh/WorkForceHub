using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using WorkForceHub.Application.Common;
using WorkForceHub.Application.Features.Tasks;
using WorkForceHub.Domain.Enums;

namespace WorkForceHub.API.Controllers;

/// <summary>
/// Manages project-scoped field tasks, eligible member assignments, status transitions, and deletions.
/// </summary>
[ApiController]
[Authorize(Roles = InternalRoles)]
[Route("api/v1/tasks")]
public sealed class TasksController(ITaskService taskService) : ApiControllerBase
{
    private const string InternalRoles =
        $"{AppRoles.CompanyAdmin},{AppRoles.ProjectManager},{AppRoles.Supervisor},{AppRoles.Worker}";

    private const string TaskManageRoles =
        $"{AppRoles.CompanyAdmin},{AppRoles.ProjectManager},{AppRoles.Supervisor}";

    private const string TaskDeleteRoles =
        $"{AppRoles.CompanyAdmin},{AppRoles.ProjectManager}";

    [HttpGet]
    [ProducesResponseType<PagedResult<TaskSummaryDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<TaskSummaryDto>>> List(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 50,
        [FromQuery] Guid? projectId = null,
        [FromQuery] WorkTaskStatus? status = null,
        [FromQuery] PriorityLevel? priority = null,
        [FromQuery] string? search = null,
        CancellationToken cancellationToken = default)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue)
        {
            return Unauthorized();
        }

        var query = new TaskQueryParams(page, pageSize, projectId, status, priority, search);
        return Ok(await taskService.ListAsync(query, userId.Value, GetCurrentUserRoles(), cancellationToken));
    }

    [HttpGet("{id:guid}")]
    [ProducesResponseType<TaskSummaryDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<TaskSummaryDto>> GetById(Guid id, CancellationToken cancellationToken)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue)
        {
            return Unauthorized();
        }

        var result = await taskService.GetByIdAsync(id, userId.Value, GetCurrentUserRoles(), cancellationToken);
        return ToActionResult(result);
    }

    [HttpPost]
    [Authorize(Roles = TaskManageRoles)]
    [ProducesResponseType<TaskSummaryDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<TaskSummaryDto>> Create(
        [FromBody] CreateTaskRequest request,
        CancellationToken cancellationToken)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue)
        {
            return Unauthorized();
        }

        var result = await taskService.CreateAsync(request, userId.Value, GetCurrentUserRoles(), cancellationToken);
        return ToActionResult(result, StatusCodes.Status201Created);
    }

    [HttpPut("{id:guid}")]
    [Authorize(Roles = TaskManageRoles)]
    [ProducesResponseType<TaskSummaryDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<TaskSummaryDto>> Update(
        Guid id,
        [FromBody] UpdateTaskRequest request,
        CancellationToken cancellationToken)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue)
        {
            return Unauthorized();
        }

        var result = await taskService.UpdateAsync(id, request, userId.Value, GetCurrentUserRoles(), cancellationToken);
        return ToActionResult(result);
    }

    [HttpPatch("{id:guid}/status")]
    [ProducesResponseType<TaskSummaryDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<TaskSummaryDto>> TransitionStatus(
        Guid id,
        [FromBody] TransitionTaskStatusRequest request,
        CancellationToken cancellationToken)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue)
        {
            return Unauthorized();
        }

        var result = await taskService.TransitionStatusAsync(id, request, userId.Value, GetCurrentUserRoles(), cancellationToken);
        return ToActionResult(result);
    }

    [HttpDelete("{id:guid}")]
    [Authorize(Roles = TaskDeleteRoles)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue)
        {
            return Unauthorized();
        }

        var result = await taskService.DeleteAsync(id, userId.Value, GetCurrentUserRoles(), cancellationToken);
        return result.IsSuccess ? NoContent() : ToProblemResult(result);
    }
}

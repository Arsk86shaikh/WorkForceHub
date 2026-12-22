using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using WorkForceHub.Application.Common;
using WorkForceHub.Application.Features.Attendance;
using WorkForceHub.Domain.Enums;

namespace WorkForceHub.API.Controllers;

/// <summary>
/// Manages server-timestamped attendance check-in/check-out, 8-hour shifts, 1-hour lunch breaks, and role-scoped visibility.
/// </summary>
[ApiController]
[Authorize(Roles = InternalRoles)]
[Route("api/v1/attendance")]
public sealed class AttendanceController(IAttendanceService attendanceService) : ApiControllerBase
{
    private const string InternalRoles =
        $"{AppRoles.CompanyAdmin},{AppRoles.ProjectManager},{AppRoles.Supervisor},{AppRoles.Worker}";

    [HttpGet("current")]
    [ProducesResponseType<AttendanceRecordDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<ActionResult<AttendanceRecordDto>> GetCurrent(CancellationToken cancellationToken)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue)
        {
            return Unauthorized();
        }

        var session = await attendanceService.GetCurrentSessionAsync(userId.Value, cancellationToken);
        return session is null ? NoContent() : Ok(session);
    }

    [HttpGet("summary")]
    [ProducesResponseType<AttendanceSummaryDto>(StatusCodes.Status200OK)]
    public async Task<ActionResult<AttendanceSummaryDto>> GetSummary(CancellationToken cancellationToken)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue)
        {
            return Unauthorized();
        }

        return Ok(await attendanceService.GetSummaryAsync(userId.Value, GetCurrentUserRoles(), cancellationToken));
    }

    [HttpGet]
    [ProducesResponseType<PagedResult<AttendanceRecordDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<AttendanceRecordDto>>> List(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 25,
        [FromQuery] DateOnly? fromDate = null,
        [FromQuery] DateOnly? toDate = null,
        [FromQuery] AttendanceStatus? status = null,
        [FromQuery] string? search = null,
        [FromQuery] bool mineOnly = false,
        CancellationToken cancellationToken = default)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue)
        {
            return Unauthorized();
        }

        var query = new AttendanceQueryParams(page, pageSize, fromDate, toDate, status, search, mineOnly);
        return Ok(await attendanceService.ListAsync(query, userId.Value, GetCurrentUserRoles(), cancellationToken));
    }

    [HttpPost("check-in")]
    [ProducesResponseType<AttendanceRecordDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<AttendanceRecordDto>> CheckIn(
        [FromBody] CheckInRequest request,
        CancellationToken cancellationToken)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue)
        {
            return Unauthorized();
        }

        var result = await attendanceService.CheckInAsync(request, userId.Value, GetCurrentUserRoles(), cancellationToken);
        return ToActionResult(result, StatusCodes.Status201Created);
    }

    [HttpPost("break-start")]
    [ProducesResponseType<AttendanceRecordDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<AttendanceRecordDto>> StartLunchBreak(CancellationToken cancellationToken)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue)
        {
            return Unauthorized();
        }

        var result = await attendanceService.StartLunchBreakAsync(userId.Value, cancellationToken);
        return ToActionResult(result);
    }

    [HttpPost("break-end")]
    [ProducesResponseType<AttendanceRecordDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<AttendanceRecordDto>> EndLunchBreak(CancellationToken cancellationToken)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue)
        {
            return Unauthorized();
        }

        var result = await attendanceService.EndLunchBreakAsync(userId.Value, cancellationToken);
        return ToActionResult(result);
    }

    [HttpPost("check-out")]
    [ProducesResponseType<AttendanceRecordDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<AttendanceRecordDto>> CheckOut(
        [FromBody] CheckOutRequest request,
        CancellationToken cancellationToken)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue)
        {
            return Unauthorized();
        }

        var result = await attendanceService.CheckOutAsync(request, userId.Value, cancellationToken);
        return ToActionResult(result);
    }

    [HttpPatch("{id:guid}/overtime")]
    [ProducesResponseType<AttendanceRecordDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<AttendanceRecordDto>> UpdateOvertime(
        Guid id,
        [FromBody] UpdateOvertimeRequest request,
        CancellationToken cancellationToken)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue)
        {
            return Unauthorized();
        }

        var result = await attendanceService.UpdateOvertimeAsync(
            id,
            request,
            userId.Value,
            GetCurrentUserRoles(),
            cancellationToken);
        return ToActionResult(result);
    }

    [HttpDelete("{id:guid}")]
    [Authorize(Roles = AppRoles.CompanyAdmin)]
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

        var result = await attendanceService.DeleteAsync(id, userId.Value, GetCurrentUserRoles(), cancellationToken);
        return result.IsSuccess ? NoContent() : ToProblemResult(result);
    }
}

using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using WorkForceHub.Application.Common;

namespace WorkForceHub.API.Controllers;

/// <summary>
/// Shared controller helpers for mapping application Result objects into RFC ProblemDetails responses.
/// </summary>
public abstract class ApiControllerBase : ControllerBase
{
    protected Guid? GetCurrentUserId()
    {
        var raw = User.FindFirstValue(ClaimTypes.NameIdentifier);
        return Guid.TryParse(raw, out var id) ? id : null;
    }

    protected IReadOnlyList<string> GetCurrentUserRoles() =>
        User.FindAll(ClaimTypes.Role).Select(c => c.Value).ToArray();

    protected string? GetClientIpAddress() =>
        HttpContext.Connection.RemoteIpAddress?.ToString();

    protected ActionResult ToProblemResult(Result result)
    {
        var error = result.Error ?? new AppError(
            ErrorType.Validation,
            "Request failed.",
            "The request could not be processed.");

        var statusCode = error.Type switch
        {
            ErrorType.Validation => StatusCodes.Status400BadRequest,
            ErrorType.Unauthorized => StatusCodes.Status401Unauthorized,
            ErrorType.Forbidden => StatusCodes.Status403Forbidden,
            ErrorType.NotFound => StatusCodes.Status404NotFound,
            ErrorType.Conflict => StatusCodes.Status409Conflict,
            ErrorType.TooManyRequests => StatusCodes.Status429TooManyRequests,
            _ => StatusCodes.Status400BadRequest
        };

        if (error.ValidationErrors is { Count: > 0 })
        {
            var validationProblem = new ValidationProblemDetails(
                new Dictionary<string, string[]>(error.ValidationErrors))
            {
                Status = statusCode,
                Title = error.Title,
                Detail = error.Detail,
                Instance = HttpContext.Request.Path
            };
            validationProblem.Extensions["correlationId"] = HttpContext.TraceIdentifier;
            return StatusCode(statusCode, validationProblem);
        }

        return Problem(
            statusCode: statusCode,
            title: error.Title,
            detail: error.Detail,
            instance: HttpContext.Request.Path);
    }

    protected ActionResult<T> ToActionResult<T>(Result<T> result, int successStatusCode = StatusCodes.Status200OK)
    {
        if (result.IsFailure)
        {
            return ToProblemResult(result);
        }

        return StatusCode(successStatusCode, result.Value);
    }
}

using System.Text.RegularExpressions;
using Serilog.Context;

namespace WorkForceHub.API.Middleware;

/// <summary>
/// Propagates or generates a safe X-Correlation-Id header for every request and attaches it to logs.
/// </summary>
public sealed partial class CorrelationIdMiddleware(RequestDelegate next)
{
    public const string HeaderName = "X-Correlation-Id";

    public async Task InvokeAsync(HttpContext context)
    {
        var correlationId = ResolveCorrelationId(context.Request.Headers[HeaderName].FirstOrDefault());
        context.TraceIdentifier = correlationId;

        context.Response.OnStarting(() =>
        {
            context.Response.Headers[HeaderName] = correlationId;
            return Task.CompletedTask;
        });

        using (LogContext.PushProperty("CorrelationId", correlationId))
        {
            await next(context);
        }
    }

    private static string ResolveCorrelationId(string? incoming)
    {
        if (!string.IsNullOrWhiteSpace(incoming) &&
            incoming.Length <= 64 &&
            ValidCorrelationIdRegex().IsMatch(incoming))
        {
            return incoming;
        }

        return Guid.NewGuid().ToString("N");
    }

    [GeneratedRegex("^[a-zA-Z0-9._-]+$")]
    private static partial Regex ValidCorrelationIdRegex();
}

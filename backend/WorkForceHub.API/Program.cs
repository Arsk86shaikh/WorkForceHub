using Serilog;
using WorkForceHub.API.Extensions;
using WorkForceHub.API.Middleware;
using WorkForceHub.Infrastructure;
using WorkForceHub.Infrastructure.Persistence;

DotEnvLoader.LoadForSolution();

var builder = WebApplication.CreateBuilder(args);

builder.Host.UseSerilog((context, configuration) =>
{
    configuration
        .ReadFrom.Configuration(context.Configuration)
        .Enrich.FromLogContext()
        .WriteTo.Console(
            outputTemplate: "[{Timestamp:HH:mm:ss} {Level:u3}] [{CorrelationId}] {Message:lj}{NewLine}{Exception}");
});

builder.Services
    .AddInfrastructure(builder.Configuration, builder.Environment.IsDevelopment())
    .AddApiFoundation(builder.Configuration);

var app = builder.Build();

if (app.Environment.IsDevelopment() &&
    string.IsNullOrWhiteSpace(app.Configuration["Jwt:SigningKey"]))
{
    app.Logger.LogWarning(
        "Jwt:SigningKey is not configured. Using an ephemeral in-memory development key; configure user-secrets for persistent tokens.");
}
else if (!app.Environment.IsDevelopment())
{
    _ = app.Services.GetRequiredService<Microsoft.Extensions.Options.IOptions<WorkForceHub.Infrastructure.Identity.JwtOptions>>().Value;
    if (!DatabaseRuntimeOptions.IsPostgresConfigured(app.Configuration.GetConnectionString("DefaultConnection")))
    {
        throw new InvalidOperationException(
            "ConnectionStrings:DefaultConnection must be configured.");
    }
}

if (app.Services.GetRequiredService<DatabaseRuntimeOptions>().UseLocalFallback)
{
    app.Logger.LogInformation(
        "ConnectionStrings:DefaultConnection is not configured. Using local Development database fallback (WorkForceHub_LocalDev).");
}

app.UseMiddleware<CorrelationIdMiddleware>();
app.UseExceptionHandler();
app.UseStatusCodePages();
app.UseSerilogRequestLogging();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.UseSwagger();
    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint("/swagger/v1/swagger.json", "WorkForceHub API v1");
    });
}
else
{
    app.UseHttpsRedirection();
}

app.UseCors(ServiceCollectionExtensions.FrontendCorsPolicy);
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

var webRootIndex = Path.Combine(app.Environment.WebRootPath ?? Path.Combine(app.Environment.ContentRootPath, "wwwroot"), "index.html");
var hasBundledFrontend = File.Exists(webRootIndex);

if (hasBundledFrontend)
{
    app.UseDefaultFiles();
    app.UseStaticFiles();
}

app.MapControllers();

if (hasBundledFrontend)
{
    app.MapFallback(async context =>
    {
        if (context.Request.Path.StartsWithSegments("/api"))
        {
            context.Response.StatusCode = StatusCodes.Status404NotFound;
            await context.Response.WriteAsJsonAsync(new { title = "Not Found", status = 404 });
            return;
        }

        context.Response.ContentType = "text/html; charset=utf-8";
        await context.Response.SendFileAsync(webRootIndex);
    });
}
else
{
    app.MapGet("/", () => Results.Ok(new
    {
        service = "WorkForceHub API",
        status = "running",
        health = "/health",
        ready = "/health/ready"
    }));
}

app.Run();

public partial class Program;

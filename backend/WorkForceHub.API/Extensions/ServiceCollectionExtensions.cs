using WorkForceHub.API.Middleware;

namespace WorkForceHub.API.Extensions;

/// <summary>
/// Registers API presentation, error handling, CORS, and OpenAPI/Swagger services.
/// </summary>
public static class ServiceCollectionExtensions
{
    public const string FrontendCorsPolicy = "FrontendPolicy";

    public static IServiceCollection AddApiFoundation(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        services.AddControllers();
        services.AddEndpointsApiExplorer();
        services.AddOpenApi();
        services.AddSwaggerGen(options =>
        {
            options.SwaggerDoc("v1", new()
            {
                Title = "WorkForceHub API",
                Version = "v1",
                Description = "Construction & Workforce Management Platform API"
            });
        });

        services.AddProblemDetails(options =>
        {
            options.CustomizeProblemDetails = context =>
            {
                context.ProblemDetails.Extensions.TryAdd(
                    "correlationId",
                    context.HttpContext.TraceIdentifier);
            };
        });
        services.AddExceptionHandler<GlobalExceptionHandler>();

        var configuredOrigins = (configuration["Frontend:Origin"] ?? "http://localhost:5173")
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

        services.AddCors(options =>
        {
            options.AddPolicy(FrontendCorsPolicy, policy =>
            {
                policy.WithOrigins(configuredOrigins)
                    .AllowAnyHeader()
                    .AllowAnyMethod()
                    .AllowCredentials();
            });
        });

        return services;
    }
}

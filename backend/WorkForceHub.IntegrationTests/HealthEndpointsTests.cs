using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using WorkForceHub.Application.DTOs;
using WorkForceHub.Application.Interfaces;
using WorkForceHub.Infrastructure.Persistence;

namespace WorkForceHub.IntegrationTests;

public sealed class HealthEndpointsTests
{
    [Fact]
    public async Task GetHealth_ReturnsOkWithCorrelationIdAndNoSecrets_WhenDbNotConfigured()
    {
        await using var factory = CreateFactory(new StubHealthChecker(DatabaseHealthState.NotConfigured));
        using var client = factory.CreateClient();
        client.DefaultRequestHeaders.Add("X-Correlation-Id", "phase0-test-corr-id");

        var response = await client.GetAsync("/health");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.TryGetValues("X-Correlation-Id", out var values));
        Assert.Equal("phase0-test-corr-id", values.Single());

        var payload = await response.Content.ReadFromJsonAsync<HealthStatusDto>();
        Assert.NotNull(payload);
        Assert.Equal("degraded", payload.Status);
        Assert.Equal("not_configured", payload.Database);
    }

    [Fact]
    public async Task GetApiHealth_ReturnsOkAndConnected_WhenDbHealthy()
    {
        await using var factory = CreateFactory(new StubHealthChecker(DatabaseHealthState.Connected));
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/api/health");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var payload = await response.Content.ReadFromJsonAsync<HealthStatusDto>();
        Assert.NotNull(payload);
        Assert.Equal("ok", payload.Status);
        Assert.Equal("connected", payload.Database);
    }

    [Fact]
    public async Task GetHealthReady_Returns503ProblemDetails_WhenDbNotConfigured()
    {
        await using var factory = CreateFactory(new StubHealthChecker(DatabaseHealthState.NotConfigured));
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/health/ready");

        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
        var raw = await response.Content.ReadAsStringAsync();
        using var json = JsonDocument.Parse(raw);
        Assert.Equal(503, json.RootElement.GetProperty("status").GetInt32());
        Assert.True(json.RootElement.TryGetProperty("correlationId", out _));
        Assert.DoesNotContain("Password", raw, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task UnhandledException_Returns500ProblemDetailsWithoutInternalMessage()
    {
        await using var factory = CreateFactory(new ThrowingHealthChecker());
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/health");

        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
        var raw = await response.Content.ReadAsStringAsync();
        Assert.DoesNotContain("TOP_SECRET_CONN_STRING", raw, StringComparison.Ordinal);

        using var json = JsonDocument.Parse(raw);
        Assert.Equal(500, json.RootElement.GetProperty("status").GetInt32());
        Assert.True(json.RootElement.TryGetProperty("correlationId", out _));
    }

    private static WebApplicationFactory<Program> CreateFactory(IDatabaseHealthChecker checker)
    {
        var dbName = $"health-test-{Guid.NewGuid():N}";

        return new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Production");
            builder.ConfigureAppConfiguration((_, config) =>
            {
                config.AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["ConnectionStrings:DefaultConnection"] = "Host=localhost;Database=health_stub",
                    ["Jwt:SigningKey"] = "IntegrationTestSigningKey_MustBeAtLeast32Chars!",
                    ["Frontend:Origin"] = "http://localhost:5173"
                });
            });
            builder.ConfigureServices(services =>
            {
                services.RemoveAll<IDbContextOptionsConfiguration<ApplicationDbContext>>();
                services.RemoveAll<DbContextOptions<ApplicationDbContext>>();
                services.AddDbContext<ApplicationDbContext>(options =>
                    options.UseInMemoryDatabase(dbName));

                services.RemoveAll<IDatabaseHealthChecker>();
                services.AddSingleton(checker);
            });
        });
    }

    private sealed class StubHealthChecker(DatabaseHealthState state) : IDatabaseHealthChecker
    {
        public Task<DatabaseHealthState> CheckAsync(CancellationToken cancellationToken) =>
            Task.FromResult(state);
    }

    private sealed class ThrowingHealthChecker : IDatabaseHealthChecker
    {
        public Task<DatabaseHealthState> CheckAsync(CancellationToken cancellationToken) =>
            throw new InvalidOperationException("TOP_SECRET_CONN_STRING");
    }
}

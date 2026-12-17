using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.IdentityModel.Tokens;
using WorkForceHub.Application.Common;
using WorkForceHub.Application.DTOs;
using WorkForceHub.Application.Features.Auth;
using WorkForceHub.Application.Features.Dashboard;
using WorkForceHub.Domain.Enums;
using WorkForceHub.Infrastructure.Persistence;

namespace WorkForceHub.IntegrationTests;

public sealed class AuthEndpointsTests
{
    private const string TestSigningKey = "WorkForceHub_Test_Signing_Key_At_Least_32_Bytes_Long!";
    private const string StrongPassword = "SiteOps!2026#Password";

    [Fact]
    public async Task BootstrapAdmin_CreatesFirstAdminOnce_AndRejectsSecondBootstrapWith409()
    {
        await using var factory = CreateFactory();
        using var client = factory.CreateClient();

        var statusBefore = await client.GetFromJsonAsync<SetupStatusDto>("/api/v1/auth/setup-status");
        Assert.NotNull(statusBefore);
        Assert.True(statusBefore.RequiresInitialAdmin);

        var firstResponse = await client.PostAsJsonAsync("/api/v1/auth/bootstrap-admin", new BootstrapAdminRequest
        {
            FullName = "Site Operations Director",
            Email = "admin@workforcehub.local",
            Password = StrongPassword
        });

        Assert.Equal(HttpStatusCode.Created, firstResponse.StatusCode);
        Assert.True(firstResponse.Headers.TryGetValues("Set-Cookie", out var setCookies));
        Assert.Contains(setCookies, c => c.Contains("wfh_refresh_token=", StringComparison.Ordinal) &&
                                         c.Contains("httponly", StringComparison.OrdinalIgnoreCase));

        var session = await firstResponse.Content.ReadFromJsonAsync<AuthSessionDto>();
        Assert.NotNull(session);
        Assert.False(string.IsNullOrWhiteSpace(session.AccessToken));
        Assert.Contains(AppRoles.CompanyAdmin, session.User.Roles);

        var statusAfter = await client.GetFromJsonAsync<SetupStatusDto>("/api/v1/auth/setup-status");
        Assert.NotNull(statusAfter);
        Assert.False(statusAfter.RequiresInitialAdmin);

        var secondResponse = await client.PostAsJsonAsync("/api/v1/auth/bootstrap-admin", new BootstrapAdminRequest
        {
            FullName = "Attacker Admin",
            Email = "attacker@workforcehub.local",
            Password = StrongPassword
        });

        Assert.Equal(HttpStatusCode.Conflict, secondResponse.StatusCode);
    }

    [Fact]
    public async Task ProtectedEndpoints_RejectUnauthenticatedInvalidAndExpiredTokensWith401()
    {
        await using var factory = CreateFactory();
        using var client = factory.CreateClient();

        var unauthMe = await client.GetAsync("/api/v1/auth/me");
        Assert.Equal(HttpStatusCode.Unauthorized, unauthMe.StatusCode);

        var unauthUsers = await client.GetAsync("/api/v1/auth/users");
        Assert.Equal(HttpStatusCode.Unauthorized, unauthUsers.StatusCode);

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", "not.a.valid.jwt");
        var malformedMe = await client.GetAsync("/api/v1/auth/me");
        Assert.Equal(HttpStatusCode.Unauthorized, malformedMe.StatusCode);

        var expiredJwt = CreateJwt(
            Guid.CreateVersion7(),
            "expired@workforcehub.local",
            AppRoles.CompanyAdmin,
            DateTime.UtcNow.AddMinutes(-10),
            DateTime.UtcNow.AddMinutes(-5));
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", expiredJwt);
        var expiredMe = await client.GetAsync("/api/v1/auth/me");
        Assert.Equal(HttpStatusCode.Unauthorized, expiredMe.StatusCode);
    }

    [Fact]
    public async Task AdminCreatesWorker_WorkerCanReadMe_ButGets403OnAdminEndpoints()
    {
        await using var factory = CreateFactory();
        using var client = factory.CreateClient();

        var adminSession = await BootstrapAdminAsync(client);
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", adminSession.AccessToken);

        var createWorker = await client.PostAsJsonAsync("/api/v1/auth/users", new CreateUserRequest
        {
            FullName = "Field Technician",
            Email = "worker@workforcehub.local",
            Password = StrongPassword,
            Role = AppRoles.Worker
        });
        Assert.Equal(HttpStatusCode.Created, createWorker.StatusCode);

        var workerLogin = await client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest
        {
            Email = "worker@workforcehub.local",
            Password = StrongPassword
        });
        Assert.Equal(HttpStatusCode.OK, workerLogin.StatusCode);
        var workerSession = await workerLogin.Content.ReadFromJsonAsync<AuthSessionDto>();
        Assert.NotNull(workerSession);

        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", workerSession.AccessToken);

        var meResponse = await client.GetAsync("/api/v1/auth/me");
        Assert.Equal(HttpStatusCode.OK, meResponse.StatusCode);

        var listUsersResponse = await client.GetAsync("/api/v1/auth/users");
        Assert.Equal(HttpStatusCode.Forbidden, listUsersResponse.StatusCode);

        var createUserByWorker = await client.PostAsJsonAsync("/api/v1/auth/users", new CreateUserRequest
        {
            FullName = "Unauthorized User",
            Email = "other@workforcehub.local",
            Password = StrongPassword,
            Role = AppRoles.Worker
        });
        Assert.Equal(HttpStatusCode.Forbidden, createUserByWorker.StatusCode);
    }

    [Fact]
    public async Task RefreshTokenRotation_AndReuseDetection_RevokesActiveSession()
    {
        await using var factory = CreateFactory();
        using var client = factory.CreateClient();

        var session1 = await BootstrapAdminAsync(client);

        var refresh1Response = await client.PostAsJsonAsync("/api/v1/auth/refresh", new RefreshTokenRequest
        {
            RefreshToken = session1.RefreshToken
        });
        Assert.Equal(HttpStatusCode.OK, refresh1Response.StatusCode);
        var session2 = await refresh1Response.Content.ReadFromJsonAsync<AuthSessionDto>();
        Assert.NotNull(session2);
        Assert.NotEqual(session1.RefreshToken, session2.RefreshToken);

        // Replaying the already-rotated token triggers reuse detection and revokes session2 too.
        var replayResponse = await client.PostAsJsonAsync("/api/v1/auth/refresh", new RefreshTokenRequest
        {
            RefreshToken = session1.RefreshToken
        });
        Assert.Equal(HttpStatusCode.Unauthorized, replayResponse.StatusCode);

        var session2AfterReplay = await client.PostAsJsonAsync("/api/v1/auth/refresh", new RefreshTokenRequest
        {
            RefreshToken = session2.RefreshToken
        });
        Assert.Equal(HttpStatusCode.Unauthorized, session2AfterReplay.StatusCode);
    }

    [Fact]
    public async Task DeactivatedUser_IsBlockedFromApiLoginAndRefresh()
    {
        await using var factory = CreateFactory();
        using var client = factory.CreateClient();

        var adminSession = await BootstrapAdminAsync(client);
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", adminSession.AccessToken);

        var createWorker = await client.PostAsJsonAsync("/api/v1/auth/users", new CreateUserRequest
        {
            FullName = "Site Worker",
            Email = "siteworker@workforcehub.local",
            Password = StrongPassword,
            Role = AppRoles.Worker
        });
        var workerProfile = await createWorker.Content.ReadFromJsonAsync<UserProfileDto>();
        Assert.NotNull(workerProfile);

        var workerLogin = await client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest
        {
            Email = "siteworker@workforcehub.local",
            Password = StrongPassword
        });
        var workerSession = await workerLogin.Content.ReadFromJsonAsync<AuthSessionDto>();
        Assert.NotNull(workerSession);

        var deactivate = await client.PatchAsJsonAsync(
            $"/api/v1/auth/users/{workerProfile.Id}/status",
            new UpdateUserStatusRequest { IsActive = false });
        Assert.Equal(HttpStatusCode.OK, deactivate.StatusCode);

        // Existing unexpired access JWT must immediately fail OnTokenValidated.
        using var workerClient = factory.CreateClient();
        workerClient.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", workerSession.AccessToken);
        var meAfterDeactivate = await workerClient.GetAsync("/api/v1/auth/me");
        Assert.Equal(HttpStatusCode.Unauthorized, meAfterDeactivate.StatusCode);

        // Refresh and login must both fail.
        var refreshAfterDeactivate = await workerClient.PostAsJsonAsync("/api/v1/auth/refresh", new RefreshTokenRequest
        {
            RefreshToken = workerSession.RefreshToken
        });
        Assert.Equal(HttpStatusCode.Unauthorized, refreshAfterDeactivate.StatusCode);

        var loginAfterDeactivate = await workerClient.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest
        {
            Email = "siteworker@workforcehub.local",
            Password = StrongPassword
        });
        Assert.Equal(HttpStatusCode.Unauthorized, loginAfterDeactivate.StatusCode);
    }

    [Fact]
    public async Task FailedLogins_TriggerAccountLockout()
    {
        await using var factory = CreateFactory();
        using var client = factory.CreateClient();

        await BootstrapAdminAsync(client);

        for (var i = 0; i < 5; i++)
        {
            var badAttempt = await client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest
            {
                Email = "admin@workforcehub.local",
                Password = "WrongPassword!123"
            });
            Assert.Equal(HttpStatusCode.Unauthorized, badAttempt.StatusCode);
        }

        // Even with the right password, account is now locked out.
        var lockedAttempt = await client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest
        {
            Email = "admin@workforcehub.local",
            Password = StrongPassword
        });
        Assert.Equal(HttpStatusCode.Unauthorized, lockedAttempt.StatusCode);
        var body = await lockedAttempt.Content.ReadAsStringAsync();
        Assert.Contains("locked", body, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task LogoutAndChangePassword_RevokeRefreshTokens()
    {
        await using var factory = CreateFactory();
        using var client = factory.CreateClient();

        var session = await BootstrapAdminAsync(client);

        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", session.AccessToken);

        var newPassword = "Updated!2026#Password";
        var changePwd = await client.PostAsJsonAsync("/api/v1/auth/change-password", new ChangePasswordRequest
        {
            CurrentPassword = StrongPassword,
            NewPassword = newPassword
        });
        Assert.Equal(HttpStatusCode.NoContent, changePwd.StatusCode);

        var oldRefresh = await client.PostAsJsonAsync("/api/v1/auth/refresh", new RefreshTokenRequest
        {
            RefreshToken = session.RefreshToken
        });
        Assert.Equal(HttpStatusCode.Unauthorized, oldRefresh.StatusCode);

        var reLogin = await client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest
        {
            Email = "admin@workforcehub.local",
            Password = newPassword
        });
        Assert.Equal(HttpStatusCode.OK, reLogin.StatusCode);
        var session2 = await reLogin.Content.ReadFromJsonAsync<AuthSessionDto>();
        Assert.NotNull(session2);

        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", session2.AccessToken);
        var logout = await client.PostAsJsonAsync("/api/v1/auth/logout", new LogoutRequest
        {
            RefreshToken = session2.RefreshToken
        });
        Assert.Equal(HttpStatusCode.NoContent, logout.StatusCode);

        var afterLogoutRefresh = await client.PostAsJsonAsync("/api/v1/auth/refresh", new RefreshTokenRequest
        {
            RefreshToken = session2.RefreshToken
        });
        Assert.Equal(HttpStatusCode.Unauthorized, afterLogoutRefresh.StatusCode);
    }

    [Fact]
    public async Task AuthEndpoints_ExceedingRateLimit_Return429ProblemDetails()
    {
        await using var factory = CreateFactory(authPermitPerMinute: 2);
        using var client = factory.CreateClient();

        for (var i = 0; i < 2; i++)
        {
            var resp = await client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest
            {
                Email = "missing@workforcehub.local",
                Password = StrongPassword
            });
            Assert.Equal(HttpStatusCode.Unauthorized, resp.StatusCode);
        }

        var rateLimited = await client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest
        {
            Email = "missing@workforcehub.local",
            Password = StrongPassword
        });

        Assert.Equal(HttpStatusCode.TooManyRequests, rateLimited.StatusCode);
        var raw = await rateLimited.Content.ReadAsStringAsync();
        using var json = JsonDocument.Parse(raw);
        Assert.Equal(429, json.RootElement.GetProperty("status").GetInt32());
        Assert.True(json.RootElement.TryGetProperty("correlationId", out _));
    }

    [Fact]
    public async Task Register_AllowsAllRolesWithoutRestriction_DoesNotAutoLogin_AndLoginValidatesRole()
    {
        await using var factory = CreateFactory();
        using var client = factory.CreateClient();

        var firstAdmin = await client.PostAsJsonAsync("/api/v1/auth/register", new RegisterRequest
        {
            FullName = "Initial Admin",
            Email = "first.admin@workforcehub.local",
            Password = StrongPassword,
            Role = AppRoles.CompanyAdmin,
            CompanyName = "Raheman Builders Pvt Ltd"
        });
        Assert.Equal(HttpStatusCode.Created, firstAdmin.StatusCode);
        Assert.False(firstAdmin.Headers.Contains("Set-Cookie"));
        var firstReg = await firstAdmin.Content.ReadFromJsonAsync<RegisterResultDto>();
        Assert.NotNull(firstReg);
        Assert.Equal("Raheman Builders Pvt Ltd", firstReg.CompanyName);
        Assert.Contains(AppRoles.CompanyAdmin, firstReg.User.Roles);

        var secondAdmin = await client.PostAsJsonAsync("/api/v1/auth/register", new RegisterRequest
        {
            FullName = "Second Admin",
            Email = "second.admin@workforcehub.local",
            Password = StrongPassword,
            Role = AppRoles.CompanyAdmin
        });
        Assert.Equal(HttpStatusCode.Created, secondAdmin.StatusCode);

        var managerResp = await client.PostAsJsonAsync("/api/v1/auth/register", new RegisterRequest
        {
            FullName = "Site PM",
            Email = "pm@workforcehub.local",
            Password = StrongPassword,
            Role = AppRoles.ProjectManager
        });
        Assert.Equal(HttpStatusCode.Created, managerResp.StatusCode);
        var managerReg = await managerResp.Content.ReadFromJsonAsync<RegisterResultDto>();
        Assert.NotNull(managerReg);
        Assert.Contains(AppRoles.ProjectManager, managerReg.User.Roles);

        var duplicateResp = await client.PostAsJsonAsync("/api/v1/auth/register", new RegisterRequest
        {
            FullName = "Duplicate PM",
            Email = "pm@workforcehub.local",
            Password = StrongPassword,
            Role = AppRoles.Worker
        });
        Assert.Equal(HttpStatusCode.Conflict, duplicateResp.StatusCode);

        // Login with mismatched role is rejected with 403 Forbidden
        var wrongRoleLogin = await client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest
        {
            Email = "pm@workforcehub.local",
            Password = StrongPassword,
            Role = AppRoles.CompanyAdmin
        });
        Assert.Equal(HttpStatusCode.Forbidden, wrongRoleLogin.StatusCode);

        // Login with exact registered role succeeds
        var validRoleLogin = await client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest
        {
            Email = "pm@workforcehub.local",
            Password = StrongPassword,
            Role = AppRoles.ProjectManager
        });
        Assert.Equal(HttpStatusCode.OK, validRoleLogin.StatusCode);
    }

    [Fact]
    public async Task DashboardSummary_ReturnsAdminMetricsOnlyForCompanyAdmin()
    {
        await using var factory = CreateFactory();
        using var client = factory.CreateClient();

        var unauth = await client.GetAsync("/api/v1/dashboard/summary");
        Assert.Equal(HttpStatusCode.Unauthorized, unauth.StatusCode);

        var adminSession = await BootstrapAdminAsync(client);

        var workerRegister = await client.PostAsJsonAsync("/api/v1/auth/register", new RegisterRequest
        {
            FullName = "Field Worker",
            Email = "worker.dash@workforcehub.local",
            Password = StrongPassword,
            Role = AppRoles.Worker
        });
        Assert.Equal(HttpStatusCode.Created, workerRegister.StatusCode);

        var workerLogin = await client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest
        {
            Email = "worker.dash@workforcehub.local",
            Password = StrongPassword,
            Role = AppRoles.Worker
        });
        Assert.Equal(HttpStatusCode.OK, workerLogin.StatusCode);
        var workerSession = await workerLogin.Content.ReadFromJsonAsync<AuthSessionDto>();
        Assert.NotNull(workerSession);

        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", adminSession.AccessToken);
        var adminSummaryResp = await client.GetAsync("/api/v1/dashboard/summary");
        Assert.Equal(HttpStatusCode.OK, adminSummaryResp.StatusCode);
        var adminSummary = await adminSummaryResp.Content.ReadFromJsonAsync<DashboardSummaryDto>();
        Assert.NotNull(adminSummary);
        Assert.Equal(AppRoles.CompanyAdmin, adminSummary.PrimaryRole);
        Assert.NotNull(adminSummary.AdminMetrics);
        Assert.Equal(2, adminSummary.AdminMetrics.TotalUsers);

        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", workerSession.AccessToken);
        var workerSummaryResp = await client.GetAsync("/api/v1/dashboard/summary");
        Assert.Equal(HttpStatusCode.OK, workerSummaryResp.StatusCode);
        var workerSummary = await workerSummaryResp.Content.ReadFromJsonAsync<DashboardSummaryDto>();
        Assert.NotNull(workerSummary);
        Assert.Equal(AppRoles.Worker, workerSummary.PrimaryRole);
        Assert.Null(workerSummary.AdminMetrics);
    }

    [Fact]
    public async Task DevelopmentFallback_WithoutPostgresConnectionString_AllowsRegisterLoginAndDashboard()
    {
        var fallbackDb = $"dev-fallback-{Guid.NewGuid():N}";
        await using var factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Development");
            builder.ConfigureAppConfiguration((_, config) =>
            {
                config.AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["ConnectionStrings:DefaultConnection"] = string.Empty,
                    ["Database:LocalFallbackName"] = fallbackDb,
                    ["Frontend:Origin"] = "http://localhost:5173"
                });
            });
        });

        using var client = factory.CreateClient();

        var health = await client.GetFromJsonAsync<HealthStatusDto>("/api/health");
        Assert.NotNull(health);
        Assert.Equal("ok", health.Status);
        Assert.Equal("connected", health.Database);

        var setupStatus = await client.GetFromJsonAsync<SetupStatusDto>("/api/v1/auth/setup-status");
        Assert.NotNull(setupStatus);
        Assert.True(setupStatus.RequiresInitialAdmin);

        var adminRegister = await client.PostAsJsonAsync("/api/v1/auth/register", new RegisterRequest
        {
            FullName = "Local Admin",
            Email = "local.admin@workforcehub.local",
            Password = StrongPassword,
            Role = AppRoles.CompanyAdmin
        });
        Assert.Equal(HttpStatusCode.Created, adminRegister.StatusCode);

        var workerRegister = await client.PostAsJsonAsync("/api/v1/auth/register", new RegisterRequest
        {
            FullName = "Local Worker",
            Email = "local.worker@workforcehub.local",
            Password = StrongPassword,
            Role = AppRoles.Worker
        });
        Assert.Equal(HttpStatusCode.Created, workerRegister.StatusCode);

        var loginResp = await client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest
        {
            Email = "local.admin@workforcehub.local",
            Password = StrongPassword,
            Role = AppRoles.CompanyAdmin
        });
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);

        var session = await loginResp.Content.ReadFromJsonAsync<AuthSessionDto>();
        Assert.NotNull(session);

        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", session.AccessToken);
        var summaryResp = await client.GetAsync("/api/v1/dashboard/summary");
        Assert.Equal(HttpStatusCode.OK, summaryResp.StatusCode);

        var summary = await summaryResp.Content.ReadFromJsonAsync<DashboardSummaryDto>();
        Assert.NotNull(summary);
        Assert.Equal(AppRoles.CompanyAdmin, summary.PrimaryRole);
        Assert.NotNull(summary.AdminMetrics);
        Assert.Equal(2, summary.AdminMetrics.TotalUsers);
    }

    private static async Task<AuthSessionDto> BootstrapAdminAsync(HttpClient client)
    {
        var response = await client.PostAsJsonAsync("/api/v1/auth/bootstrap-admin", new BootstrapAdminRequest
        {
            FullName = "Site Operations Director",
            Email = "admin@workforcehub.local",
            Password = StrongPassword
        });
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<AuthSessionDto>())!;
    }

    private static string CreateJwt(
        Guid userId,
        string email,
        string role,
        DateTime notBeforeUtc,
        DateTime expiresUtc)
    {
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(TestSigningKey));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(
            issuer: "WorkForceHub",
            audience: "WorkForceHub.Client",
            claims:
            [
                new Claim(JwtRegisteredClaimNames.Sub, userId.ToString()),
                new Claim(ClaimTypes.NameIdentifier, userId.ToString()),
                new Claim(ClaimTypes.Email, email),
                new Claim(ClaimTypes.Role, role)
            ],
            notBefore: notBeforeUtc,
            expires: expiresUtc,
            signingCredentials: creds);

        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    private static WebApplicationFactory<Program> CreateFactory(int authPermitPerMinute = 100)
    {
        var dbName = $"auth-test-{Guid.NewGuid():N}";

        return new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Production");
            builder.ConfigureAppConfiguration((_, config) =>
            {
                config.AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["ConnectionStrings:DefaultConnection"] = "Host=localhost;Database=auth_test",
                    ["Jwt:Issuer"] = "WorkForceHub",
                    ["Jwt:Audience"] = "WorkForceHub.Client",
                    ["Jwt:SigningKey"] = TestSigningKey,
                    ["Jwt:AccessTokenMinutes"] = "15",
                    ["Jwt:RefreshTokenDays"] = "7",
                    ["RateLimiting:AuthPermitPerMinute"] = authPermitPerMinute.ToString(),
                    ["Frontend:Origin"] = "http://localhost:5173"
                });
            });
            builder.ConfigureServices(services =>
            {
                services.RemoveAll<IDbContextOptionsConfiguration<ApplicationDbContext>>();
                services.RemoveAll<DbContextOptions<ApplicationDbContext>>();
                services.AddDbContext<ApplicationDbContext>(options =>
                    options.UseInMemoryDatabase(dbName));
            });
        });
    }
}

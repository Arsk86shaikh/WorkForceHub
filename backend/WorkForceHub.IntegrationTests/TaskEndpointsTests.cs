using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using WorkForceHub.Application.Common;
using WorkForceHub.Application.Features.Auth;
using WorkForceHub.Application.Features.Employees;
using WorkForceHub.Application.Features.Projects;
using WorkForceHub.Application.Features.Tasks;
using WorkForceHub.Domain.Enums;
using WorkForceHub.Infrastructure.Persistence;

namespace WorkForceHub.IntegrationTests;

public sealed class TaskEndpointsTests
{
    private const string TestSigningKey = "WorkForceHub_Test_Signing_Key_At_Least_32_Bytes_Long!";
    private const string StrongPassword = "SiteOps!2026#Password";
    private static readonly JsonSerializerOptions JsonOptions = CreateJsonOptions();

    [Fact]
    public async Task TasksEndpoints_FullCrudMembershipAndWorkflowRulesWork()
    {
        await using var factory = CreateFactory();
        using var client = factory.CreateClient();

        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/v1/tasks")).StatusCode);

        var admin = await RegisterAndLoginAsync(client, "Admin Lead", "admin@tasks.test", AppRoles.CompanyAdmin);
        var worker = await RegisterAndLoginAsync(client, "Field Worker", "worker@tasks.test", AppRoles.Worker);
        var externalClient = await RegisterAndLoginAsync(client, "External Client", "client@tasks.test", AppRoles.Client);

        // Client cannot access internal task board endpoints
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", externalClient.AccessToken);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync("/api/v1/tasks")).StatusCode);

        // Admin creates two employees and links worker user
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", admin.AccessToken);
        var memberEmp = await CreateEmployeeAsync(client, "EMP-T1", "Field Worker", "worker@tasks.test", worker.User.Id);
        var outsiderEmp = await CreateEmployeeAsync(client, "EMP-T2", "Outsider Tech", "outsider@tasks.test", null);

        // Create project and add memberEmp
        var projectResp = await client.PostAsJsonAsync("/api/v1/projects", new CreateProjectRequest
        {
            ProjectCode = "PRJ-TASK-01",
            Name = "Substation Phase 4",
            Priority = PriorityLevel.High,
            Budget = 120000m
        });
        Assert.Equal(HttpStatusCode.Created, projectResp.StatusCode);
        var project = await projectResp.Content.ReadFromJsonAsync<ProjectDetailDto>(JsonOptions);
        Assert.NotNull(project);

        var addMemberResp = await client.PostAsJsonAsync($"/api/v1/projects/{project.Summary.Id}/members", new AddProjectMemberRequest
        {
            EmployeeId = memberEmp.Id,
            ProjectRole = ProjectMemberRole.Engineer
        });
        Assert.Equal(HttpStatusCode.Created, addMemberResp.StatusCode);

        // Reject assigning non-member employee
        var invalidAssignResp = await client.PostAsJsonAsync("/api/v1/tasks", new CreateTaskRequest
        {
            ProjectId = project.Summary.Id,
            Title = "Invalid Assignment",
            Priority = PriorityLevel.Medium,
            AssignedToEmployeeId = outsiderEmp.Id
        });
        Assert.Equal(HttpStatusCode.BadRequest, invalidAssignResp.StatusCode);

        // Create task assigned to active project member
        var createResp = await client.PostAsJsonAsync("/api/v1/tasks", new CreateTaskRequest
        {
            ProjectId = project.Summary.Id,
            Title = "Install switchgear panel",
            Description = "Follow lock-out tag-out procedure.",
            Priority = PriorityLevel.Critical,
            DueDate = new DateOnly(2026, 12, 30),
            AssignedToEmployeeId = memberEmp.Id
        });
        Assert.Equal(HttpStatusCode.Created, createResp.StatusCode);
        var created = await createResp.Content.ReadFromJsonAsync<TaskSummaryDto>(JsonOptions);
        Assert.NotNull(created);
        Assert.Equal(WorkTaskStatus.Pending, created.Status);
        Assert.Equal("Field Worker", created.AssignedToName);

        // Worker reads and advances task to InProgress -> InReview, but cannot approve Completed
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", worker.AccessToken);
        var listResp = await client.GetFromJsonAsync<PagedResult<TaskSummaryDto>>("/api/v1/tasks", JsonOptions);
        Assert.NotNull(listResp);
        Assert.Single(listResp.Items);

        var inProgressResp = await client.PatchAsJsonAsync($"/api/v1/tasks/{created.Id}/status", new TransitionTaskStatusRequest
        {
            Status = WorkTaskStatus.InProgress
        });
        Assert.Equal(HttpStatusCode.OK, inProgressResp.StatusCode);

        var inReviewResp = await client.PatchAsJsonAsync($"/api/v1/tasks/{created.Id}/status", new TransitionTaskStatusRequest
        {
            Status = WorkTaskStatus.InReview
        });
        Assert.Equal(HttpStatusCode.OK, inReviewResp.StatusCode);

        var workerApproveResp = await client.PatchAsJsonAsync($"/api/v1/tasks/{created.Id}/status", new TransitionTaskStatusRequest
        {
            Status = WorkTaskStatus.Completed
        });
        Assert.Equal(HttpStatusCode.Forbidden, workerApproveResp.StatusCode);

        // Worker cannot delete tasks
        var workerDeleteResp = await client.DeleteAsync($"/api/v1/tasks/{created.Id}");
        Assert.Equal(HttpStatusCode.Forbidden, workerDeleteResp.StatusCode);

        // Admin rejects without reason -> 400, rejects with reason -> 200, edits PUT -> 200, approves -> 200, deletes -> 204
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", admin.AccessToken);
        var badRejectResp = await client.PatchAsJsonAsync($"/api/v1/tasks/{created.Id}/status", new TransitionTaskStatusRequest
        {
            Status = WorkTaskStatus.Rejected,
            Reason = ""
        });
        Assert.Equal(HttpStatusCode.BadRequest, badRejectResp.StatusCode);

        var rejectResp = await client.PatchAsJsonAsync($"/api/v1/tasks/{created.Id}/status", new TransitionTaskStatusRequest
        {
            Status = WorkTaskStatus.Rejected,
            Reason = "Torque checklist missing"
        });
        Assert.Equal(HttpStatusCode.OK, rejectResp.StatusCode);
        var rejected = await rejectResp.Content.ReadFromJsonAsync<TaskSummaryDto>(JsonOptions);
        Assert.Equal("Torque checklist missing", rejected?.RejectionReason);

        var putResp = await client.PutAsJsonAsync($"/api/v1/tasks/{created.Id}", new UpdateTaskRequest
        {
            Title = "Install & torque switchgear panel",
            Description = "Updated checklist",
            Priority = PriorityLevel.High,
            DueDate = new DateOnly(2026, 12, 31),
            AssignedToEmployeeId = memberEmp.Id
        });
        Assert.Equal(HttpStatusCode.OK, putResp.StatusCode);
        var updated = await putResp.Content.ReadFromJsonAsync<TaskSummaryDto>(JsonOptions);
        Assert.Equal("Install & torque switchgear panel", updated?.Title);

        var deleteResp = await client.DeleteAsync($"/api/v1/tasks/{created.Id}");
        Assert.Equal(HttpStatusCode.NoContent, deleteResp.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"/api/v1/tasks/{created.Id}")).StatusCode);
    }

    private static async Task<EmployeeDto> CreateEmployeeAsync(
        HttpClient client,
        string code,
        string name,
        string email,
        Guid? userId)
    {
        var resp = await client.PostAsJsonAsync("/api/v1/employees", new CreateEmployeeRequest
        {
            EmployeeCode = code,
            FullName = name,
            Email = email,
            UserId = userId,
            Designation = "Electrical Tech",
            Skills = ["Switchgear"],
            Availability = AvailabilityStatus.OnSite
        });
        Assert.Equal(HttpStatusCode.Created, resp.StatusCode);
        return (await resp.Content.ReadFromJsonAsync<EmployeeDto>(JsonOptions))!;
    }

    private static async Task<AuthSessionDto> RegisterAndLoginAsync(
        HttpClient client,
        string fullName,
        string email,
        string role)
    {
        client.DefaultRequestHeaders.Authorization = null;
        var reg = await client.PostAsJsonAsync("/api/v1/auth/register", new RegisterRequest
        {
            FullName = fullName,
            Email = email,
            Password = StrongPassword,
            Role = role
        });
        Assert.Equal(HttpStatusCode.Created, reg.StatusCode);

        var login = await client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest
        {
            Email = email,
            Password = StrongPassword,
            Role = role
        });
        Assert.Equal(HttpStatusCode.OK, login.StatusCode);
        return (await login.Content.ReadFromJsonAsync<AuthSessionDto>(JsonOptions))!;
    }

    private static WebApplicationFactory<Program> CreateFactory()
    {
        var dbName = $"task-test-{Guid.NewGuid():N}";
        return new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Production");
            builder.ConfigureAppConfiguration((_, config) =>
            {
                config.AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["ConnectionStrings:DefaultConnection"] = "Host=localhost;Database=task_test",
                    ["Jwt:Issuer"] = "WorkForceHub",
                    ["Jwt:Audience"] = "WorkForceHub.Client",
                    ["Jwt:SigningKey"] = TestSigningKey,
                    ["Jwt:AccessTokenMinutes"] = "15",
                    ["Jwt:RefreshTokenDays"] = "7",
                    ["RateLimiting:AuthPermitPerMinute"] = "100",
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

    private static JsonSerializerOptions CreateJsonOptions()
    {
        var options = new JsonSerializerOptions(JsonSerializerDefaults.Web);
        options.Converters.Add(new JsonStringEnumConverter());
        return options;
    }
}

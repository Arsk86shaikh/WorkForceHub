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
using WorkForceHub.Application.Features.Clients;
using WorkForceHub.Application.Features.Employees;
using WorkForceHub.Application.Features.Projects;
using WorkForceHub.Domain.Enums;
using WorkForceHub.Infrastructure.Persistence;

namespace WorkForceHub.IntegrationTests;

public sealed class ProjectEndpointsTests
{
    private const string TestSigningKey = "WorkForceHub_Test_Signing_Key_At_Least_32_Bytes_Long!";
    private const string StrongPassword = "SiteOps!2026#Password";
    private static readonly JsonSerializerOptions JsonOptions = CreateJsonOptions();

    [Fact]
    public async Task ProjectResourceAuthorization_EnforcesMembershipAndClientPortalIsolation()
    {
        await using var factory = CreateFactory();
        using var client = factory.CreateClient();

        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/v1/projects")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/v1/clients")).StatusCode);

        var admin = await RegisterAsync(client, "Admin User", "admin@proj.test", AppRoles.CompanyAdmin);
        var pmA = await RegisterAsync(client, "PM Alpha", "pma@proj.test", AppRoles.ProjectManager);
        var pmB = await RegisterAsync(client, "PM Beta", "pmb@proj.test", AppRoles.ProjectManager);
        var workerAssigned = await RegisterAsync(client, "Assigned Worker", "wa@proj.test", AppRoles.Worker);
        var workerUnrelated = await RegisterAsync(client, "Other Worker", "wb@proj.test", AppRoles.Worker);
        var clientUserA = await RegisterAsync(client, "Client Rep A", "clienta@proj.test", AppRoles.Client);
        var clientUserB = await RegisterAsync(client, "Client Rep B", "clientb@proj.test", AppRoles.Client);

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", admin.AccessToken);

        // Create linked Employee profiles for internal users
        var empPmA = await CreateEmployeeAsync(client, "EMP-PMA", "PM Alpha", "pma@proj.test", pmA.User.Id);
        var empPmB = await CreateEmployeeAsync(client, "EMP-PMB", "PM Beta", "pmb@proj.test", pmB.User.Id);
        var empWorkerA = await CreateEmployeeAsync(client, "EMP-WKA", "Assigned Worker", "wa@proj.test", workerAssigned.User.Id);
        _ = await CreateEmployeeAsync(client, "EMP-WKB", "Other Worker", "wb@proj.test", workerUnrelated.User.Id);

        // Create 2 client orgs and map client user accounts
        var clientOrgA = await CreateClientOrgAsync(client, "Metro Rail Authority");
        var clientOrgB = await CreateClientOrgAsync(client, "Coastline Ports Ltd");

        var linkA = await client.PostAsJsonAsync($"/api/v1/clients/{clientOrgA.Id}/users", new LinkClientUserRequest
        {
            UserId = clientUserA.User.Id
        });
        Assert.Equal(HttpStatusCode.Created, linkA.StatusCode);

        var linkB = await client.PostAsJsonAsync($"/api/v1/clients/{clientOrgB.Id}/users", new LinkClientUserRequest
        {
            UserId = clientUserB.User.Id
        });
        Assert.Equal(HttpStatusCode.Created, linkB.StatusCode);

        // Reject linking non-Client account to client org
        var badLink = await client.PostAsJsonAsync($"/api/v1/clients/{clientOrgA.Id}/users", new LinkClientUserRequest
        {
            UserId = workerAssigned.User.Id
        });
        Assert.Equal(HttpStatusCode.BadRequest, badLink.StatusCode);

        // Reject assigning a non-ProjectManager employee (Worker) as Project Manager
        var nonPmResp = await client.PostAsJsonAsync("/api/v1/projects", new CreateProjectRequest
        {
            ProjectCode = "PRJ-BAD-PM",
            Name = "Invalid PM Test",
            ManagerEmployeeId = empWorkerA.Id,
            Budget = 10000m
        });
        Assert.Equal(HttpStatusCode.BadRequest, nonPmResp.StatusCode);

        // Admin creates Project A (PM Alpha + ClientOrg A) & Project B (PM Beta + ClientOrg B)
        var projectA = await CreateProjectAsync(client, "PRJ-A", "Substation Grid A", clientOrgA.Id, empPmA.Id, 250000m);
        var projectB = await CreateProjectAsync(client, "PRJ-B", "Harbor Crane B", clientOrgB.Id, empPmB.Id, 480000m);

        // Assign Worker A to Project A and create Milestone M1
        var addWorkerA = await client.PostAsJsonAsync($"/api/v1/projects/{projectA.Summary.Id}/members", new AddProjectMemberRequest
        {
            EmployeeId = empWorkerA.Id,
            ProjectRole = ProjectMemberRole.Engineer
        });
        Assert.Equal(HttpStatusCode.Created, addWorkerA.StatusCode);

        var milestoneResp = await client.PostAsJsonAsync($"/api/v1/projects/{projectA.Summary.Id}/milestones", new CreateMilestoneRequest
        {
            Name = "Phase 1 Commissioning",
            DueDate = new DateOnly(2026, 9, 1)
        });
        Assert.Equal(HttpStatusCode.Created, milestoneResp.StatusCode);
        var milestone = (await milestoneResp.Content.ReadFromJsonAsync<MilestoneDto>(JsonOptions))!;

        // PM Alpha sees ONLY Project A with hidden budget, can manage Project A, gets 403 on Project B
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", pmA.AccessToken);
        var pmAList = await client.GetFromJsonAsync<PagedResult<ProjectSummaryDto>>("/api/v1/projects", JsonOptions);
        Assert.NotNull(pmAList);
        Assert.Single(pmAList.Items);
        Assert.Equal("PRJ-A", pmAList.Items[0].ProjectCode);
        Assert.Null(pmAList.Items[0].Budget);

        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync($"/api/v1/projects/{projectA.Summary.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync($"/api/v1/projects/{projectB.Summary.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.PatchAsJsonAsync(
            $"/api/v1/projects/{projectB.Summary.Id}/status",
            new TransitionProjectStatusRequest { Status = ProjectStatus.Active })).StatusCode);

        // Assigned Worker sees Project A only with hidden budget and cannot mutate project members/milestones
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", workerAssigned.AccessToken);
        var workerAList = await client.GetFromJsonAsync<PagedResult<ProjectSummaryDto>>("/api/v1/projects", JsonOptions);
        Assert.NotNull(workerAList);
        Assert.Single(workerAList.Items);
        Assert.Null(workerAList.Items[0].Budget);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync($"/api/v1/projects/{projectA.Summary.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync($"/api/v1/projects/{projectB.Summary.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.PostAsJsonAsync(
            $"/api/v1/projects/{projectA.Summary.Id}/milestones",
            new CreateMilestoneRequest { Name = "Unauthorized" })).StatusCode);

        // Unrelated Worker sees empty list and 403 on Project A
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", workerUnrelated.AccessToken);
        var workerBList = await client.GetFromJsonAsync<PagedResult<ProjectSummaryDto>>("/api/v1/projects", JsonOptions);
        Assert.NotNull(workerBList);
        Assert.Empty(workerBList.Items);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync($"/api/v1/projects/{projectA.Summary.Id}")).StatusCode);

        // Client A sees Project A with visible budget and masked internal members, 403 on Project B, and can approve Project A milestone
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", clientUserA.AccessToken);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync("/api/v1/clients")).StatusCode);
        var clientAList = await client.GetFromJsonAsync<PagedResult<ProjectSummaryDto>>("/api/v1/projects", JsonOptions);
        Assert.NotNull(clientAList);
        Assert.Single(clientAList.Items);
        Assert.Equal(250000m, clientAList.Items[0].Budget);

        var clientADetail = await client.GetFromJsonAsync<ProjectDetailDto>($"/api/v1/projects/{projectA.Summary.Id}", JsonOptions);
        Assert.NotNull(clientADetail);
        Assert.Empty(clientADetail.Members);
        Assert.Single(clientADetail.Milestones);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync($"/api/v1/projects/{projectB.Summary.Id}")).StatusCode);

        var clientReview = await client.PostAsJsonAsync(
            $"/api/v1/projects/{projectA.Summary.Id}/milestones/{milestone.Id}/client-review",
            new ClientMilestoneReviewRequest { Approved = true, Feedback = "Signed off by client" });
        Assert.Equal(HttpStatusCode.OK, clientReview.StatusCode);
        var reviewed = (await clientReview.Content.ReadFromJsonAsync<MilestoneDto>(JsonOptions))!;
        Assert.True(reviewed.ClientApproved);

        // Client B cannot review Client A's milestone
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", clientUserB.AccessToken);
        var crossClientReview = await client.PostAsJsonAsync(
            $"/api/v1/projects/{projectA.Summary.Id}/milestones/{milestone.Id}/client-review",
            new ClientMilestoneReviewRequest { Approved = false, Feedback = "Blocked" });
        Assert.Equal(HttpStatusCode.Forbidden, crossClientReview.StatusCode);
    }

    [Fact]
    public async Task ProjectLifecycle_ValidatesTransitionsUniqueCodeAndArchivedVisibility()
    {
        await using var factory = CreateFactory();
        using var client = factory.CreateClient();

        var admin = await RegisterAsync(client, "Admin Chief", "admin@life.test", AppRoles.CompanyAdmin);
        var clientUser = await RegisterAsync(client, "Client Portal", "cp@life.test", AppRoles.Client);

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", admin.AccessToken);
        var clientOrg = await CreateClientOrgAsync(client, "Solar Grid Corp");
        await client.PostAsJsonAsync($"/api/v1/clients/{clientOrg.Id}/users", new LinkClientUserRequest
        {
            UserId = clientUser.User.Id
        });

        var proj = await CreateProjectAsync(client, "PRJ-500", "Solar Array", clientOrg.Id, null, 100000m);

        // Duplicate project code -> 409 Conflict
        var dupResp = await client.PostAsJsonAsync("/api/v1/projects", new CreateProjectRequest
        {
            ProjectCode = "prj-500",
            Name = "Duplicate",
            Budget = 1000m
        });
        Assert.Equal(HttpStatusCode.Conflict, dupResp.StatusCode);

        // Invalid jump Planning -> Completed -> 400 BadRequest
        var badJump = await client.PatchAsJsonAsync(
            $"/api/v1/projects/{proj.Summary.Id}/status",
            new TransitionProjectStatusRequest { Status = ProjectStatus.Completed });
        Assert.Equal(HttpStatusCode.BadRequest, badJump.StatusCode);

        // Legal sequence: Planning -> Active -> Completed -> Archived
        Assert.Equal(HttpStatusCode.OK, (await client.PatchAsJsonAsync(
            $"/api/v1/projects/{proj.Summary.Id}/status",
            new TransitionProjectStatusRequest { Status = ProjectStatus.Active })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.PatchAsJsonAsync(
            $"/api/v1/projects/{proj.Summary.Id}/status",
            new TransitionProjectStatusRequest { Status = ProjectStatus.Completed })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.PatchAsJsonAsync(
            $"/api/v1/projects/{proj.Summary.Id}/status",
            new TransitionProjectStatusRequest { Status = ProjectStatus.Archived })).StatusCode);

        // Archived projects are hidden from Client portal reads
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", clientUser.AccessToken);
        var clientList = await client.GetFromJsonAsync<PagedResult<ProjectSummaryDto>>("/api/v1/projects", JsonOptions);
        Assert.NotNull(clientList);
        Assert.Empty(clientList.Items);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync($"/api/v1/projects/{proj.Summary.Id}")).StatusCode);
    }

    private static async Task<EmployeeDto> CreateEmployeeAsync(
        HttpClient client,
        string code,
        string fullName,
        string email,
        Guid userId)
    {
        var resp = await client.PostAsJsonAsync("/api/v1/employees", new CreateEmployeeRequest
        {
            EmployeeCode = code,
            FullName = fullName,
            Email = email,
            UserId = userId,
            Designation = "Project Staff"
        });
        resp.EnsureSuccessStatusCode();
        return (await resp.Content.ReadFromJsonAsync<EmployeeDto>(JsonOptions))!;
    }

    private static async Task<ClientDto> CreateClientOrgAsync(HttpClient client, string name)
    {
        var resp = await client.PostAsJsonAsync("/api/v1/clients", new CreateClientRequest { Name = name });
        resp.EnsureSuccessStatusCode();
        return (await resp.Content.ReadFromJsonAsync<ClientDto>(JsonOptions))!;
    }

    private static async Task<ProjectDetailDto> CreateProjectAsync(
        HttpClient client,
        string code,
        string name,
        Guid? clientId,
        Guid? managerEmployeeId,
        decimal budget)
    {
        var resp = await client.PostAsJsonAsync("/api/v1/projects", new CreateProjectRequest
        {
            ProjectCode = code,
            Name = name,
            ClientId = clientId,
            ManagerEmployeeId = managerEmployeeId,
            Priority = PriorityLevel.High,
            Budget = budget
        });
        resp.EnsureSuccessStatusCode();
        return (await resp.Content.ReadFromJsonAsync<ProjectDetailDto>(JsonOptions))!;
    }

    private static async Task<AuthSessionDto> RegisterAsync(
        HttpClient client,
        string fullName,
        string email,
        string role)
    {
        var resp = await client.PostAsJsonAsync("/api/v1/auth/register", new RegisterRequest
        {
            FullName = fullName,
            Email = email,
            Password = StrongPassword,
            Role = role
        });
        resp.EnsureSuccessStatusCode();

        var loginResp = await client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest
        {
            Email = email,
            Password = StrongPassword,
            Role = role
        });
        loginResp.EnsureSuccessStatusCode();
        return (await loginResp.Content.ReadFromJsonAsync<AuthSessionDto>(JsonOptions))!;
    }

    private static JsonSerializerOptions CreateJsonOptions()
    {
        var options = new JsonSerializerOptions(JsonSerializerDefaults.Web);
        options.Converters.Add(new JsonStringEnumConverter());
        return options;
    }

    private static WebApplicationFactory<Program> CreateFactory()
    {
        var dbName = $"projects-test-{Guid.NewGuid():N}";

        return new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Production");
            builder.ConfigureAppConfiguration((_, config) =>
            {
                config.AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["ConnectionStrings:DefaultConnection"] = "Host=localhost;Database=projects_test",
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
}

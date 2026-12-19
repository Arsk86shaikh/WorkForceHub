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
using WorkForceHub.Application.Features.Company;
using WorkForceHub.Application.Features.Departments;
using WorkForceHub.Application.Features.Employees;
using WorkForceHub.Application.Features.Teams;
using WorkForceHub.Domain.Enums;
using WorkForceHub.Infrastructure.Persistence;

namespace WorkForceHub.IntegrationTests;

public sealed class WorkforceEndpointsTests
{
    private const string TestSigningKey = "WorkForceHub_Test_Signing_Key_At_Least_32_Bytes_Long!";
    private const string StrongPassword = "SiteOps!2026#Password";
    private static readonly JsonSerializerOptions JsonOptions = CreateJsonOptions();

    [Fact]
    public async Task WorkforceEndpoints_EnforceAuthAndRoleRestrictions()
    {
        await using var factory = CreateFactory();
        using var client = factory.CreateClient();

        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/v1/company")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/v1/departments")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/v1/employees")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/v1/teams")).StatusCode);

        var adminSession = await RegisterAsync(client, "Admin User", "admin@wfh.test", AppRoles.CompanyAdmin);
        var managerSession = await RegisterAsync(client, "PM User", "pm@wfh.test", AppRoles.ProjectManager);
        var workerSession = await RegisterAsync(client, "Worker User", "worker@wfh.test", AppRoles.Worker);
        var clientSession = await RegisterAsync(client, "Client User", "client@wfh.test", AppRoles.Client);

        // Client is denied internal company & workforce endpoints
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", clientSession.AccessToken);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync("/api/v1/company")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync("/api/v1/departments")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync("/api/v1/employees")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync("/api/v1/teams")).StatusCode);

        // Worker can read company & departments, but cannot edit or access directory/teams admin endpoints
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", workerSession.AccessToken);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/v1/company")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/v1/departments")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync("/api/v1/employees")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync("/api/v1/teams")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.PostAsJsonAsync("/api/v1/departments", new CreateDepartmentRequest { Code = "EL", Name = "Electrical" })).StatusCode);

        // ProjectManager can read employees, create non-admin employees (e.g. Supervisor), and manage teams, but cannot create departments
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", managerSession.AccessToken);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/v1/employees")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.PostAsJsonAsync("/api/v1/departments", new CreateDepartmentRequest { Code = "EL", Name = "Electrical" })).StatusCode);

        // PM cannot link a CompanyAdmin account as an employee
        Assert.Equal(HttpStatusCode.Forbidden, (await client.PostAsJsonAsync("/api/v1/employees", new CreateEmployeeRequest
        {
            EmployeeCode = "EMP-ADM-BLK",
            FullName = "Blocked Admin Link",
            Email = "blocked-adm@wfh.test",
            UserId = adminSession.User.Id,
            Designation = "Admin"
        })).StatusCode);

        var pmTeamCreate = await client.PostAsJsonAsync("/api/v1/teams", new CreateTeamRequest { Name = "PM Field Crew" });
        Assert.Equal(HttpStatusCode.Created, pmTeamCreate.StatusCode);

        // Full hierarchy flow: Admin adds dept + PM -> PM adds Supervisor + Worker + Team -> Supervisor adds member to own team -> hierarchy rollup matches
        var supervisorSession = await RegisterAsync(client, "Supervisor Lead", "sup@wfh.test", AppRoles.Supervisor);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminSession.AccessToken);
        var deptResp = await client.PostAsJsonAsync("/api/v1/departments", new CreateDepartmentRequest { Code = "CIV", Name = "Civil" });
        Assert.Equal(HttpStatusCode.Created, deptResp.StatusCode);
        var dept = await deptResp.Content.ReadFromJsonAsync<DepartmentDto>(JsonOptions);

        var pmEmpResp = await client.PostAsJsonAsync("/api/v1/employees", new CreateEmployeeRequest
        {
            EmployeeCode = "EMP-PM1",
            FullName = "PM User",
            Email = "pm@wfh.test",
            DepartmentId = dept!.Id,
            UserId = managerSession.User.Id,
            Designation = "Project Manager"
        });
        Assert.Equal(HttpStatusCode.Created, pmEmpResp.StatusCode);
        var pmEmp = await pmEmpResp.Content.ReadFromJsonAsync<EmployeeDto>(JsonOptions);

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", managerSession.AccessToken);
        var supEmpResp = await client.PostAsJsonAsync("/api/v1/employees", new CreateEmployeeRequest
        {
            EmployeeCode = "EMP-SUP1",
            FullName = "Supervisor Lead",
            Email = "sup@wfh.test",
            DepartmentId = dept.Id,
            UserId = supervisorSession.User.Id,
            Designation = "Site Supervisor"
        });
        Assert.Equal(HttpStatusCode.Created, supEmpResp.StatusCode);
        var supEmp = await supEmpResp.Content.ReadFromJsonAsync<EmployeeDto>(JsonOptions);
        Assert.Equal(pmEmp!.Id, supEmp!.ManagerEmployeeId); // Auto-linked under PM

        var workerEmpResp = await client.PostAsJsonAsync("/api/v1/employees", new CreateEmployeeRequest
        {
            EmployeeCode = "EMP-W1",
            FullName = "Worker User",
            Email = "worker@wfh.test",
            DepartmentId = dept.Id,
            ManagerEmployeeId = supEmp.Id,
            UserId = workerSession.User.Id,
            Designation = "Mason"
        });
        Assert.Equal(HttpStatusCode.Created, workerEmpResp.StatusCode);
        var workerEmp = await workerEmpResp.Content.ReadFromJsonAsync<EmployeeDto>(JsonOptions);

        var supTeamResp = await client.PostAsJsonAsync("/api/v1/teams", new CreateTeamRequest
        {
            Name = "Civil Crew A",
            DepartmentId = dept.Id,
            TeamLeadEmployeeId = supEmp.Id
        });
        Assert.Equal(HttpStatusCode.Created, supTeamResp.StatusCode);
        var supTeam = await supTeamResp.Content.ReadFromJsonAsync<TeamDto>(JsonOptions);

        // Supervisor can add Worker to their own team, blocked on unrelated PM Field Crew team
        var otherTeam = await pmTeamCreate.Content.ReadFromJsonAsync<TeamDto>(JsonOptions);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", supervisorSession.AccessToken);
        var supAddOwnResp = await client.PostAsJsonAsync($"/api/v1/teams/{supTeam!.Id}/members", new AddTeamMemberRequest
        {
            EmployeeId = workerEmp!.Id,
            RoleInTeam = "Mason",
            StartDate = DateOnly.FromDateTime(DateTime.UtcNow)
        });
        Assert.Equal(HttpStatusCode.Created, supAddOwnResp.StatusCode);

        var supAddOtherResp = await client.PostAsJsonAsync($"/api/v1/teams/{otherTeam!.Id}/members", new AddTeamMemberRequest
        {
            EmployeeId = workerEmp.Id,
            RoleInTeam = "Mason",
            StartDate = DateOnly.FromDateTime(DateTime.UtcNow)
        });
        Assert.Equal(HttpStatusCode.Forbidden, supAddOtherResp.StatusCode);

        var hierarchy = await client.GetFromJsonAsync<OrganizationHierarchyDto>("/api/v1/employees/hierarchy", JsonOptions);
        Assert.NotNull(hierarchy);
        Assert.Equal(3, hierarchy.TotalActiveEmployees);
        var civDept = Assert.Single(hierarchy.Departments, d => d.DepartmentId == dept.Id);
        Assert.Equal(3, civDept.TotalEmployees);
        var supSummary = Assert.Single(civDept.Supervisors, s => s.EmployeeId == supEmp.Id);
        Assert.Equal(1, supSummary.TotalEmployeesUnderSupervisor);
        Assert.Equal("PM User", supSummary.ReportingManagerName);

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminSession.AccessToken);
        var companyGet = await client.GetAsync("/api/v1/company");
        Assert.Equal(HttpStatusCode.OK, companyGet.StatusCode);
    }

    [Fact]
    public async Task Phase2WorkforceLifecycle_SupportsCompanyDepartmentsEmployeesAndConflictAwareTeams()
    {
        await using var factory = CreateFactory();
        using var client = factory.CreateClient();

        var adminSession = await RegisterAsync(client, "Admin Lead", "admin@wfh.test", AppRoles.CompanyAdmin);
        var workerUser = await RegisterAsync(client, "Karan Mehta", "karan@wfh.test", AppRoles.Worker);
        var clientUser = await RegisterAsync(client, "External Client", "ext@client.test", AppRoles.Client);

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminSession.AccessToken);

        // Update company settings
        var companyUpdate = await client.PutAsJsonAsync("/api/v1/company", new UpdateCompanyProfileRequest
        {
            Name = "Horizon Infra Builders",
            RegistrationDetails = "CIN-2026-88",
            Timezone = "Asia/Kolkata",
            Currency = "inr",
            PrimaryLocation = "Pune Yard",
            ContactEmail = "ops@horizon.test"
        });
        Assert.Equal(HttpStatusCode.OK, companyUpdate.StatusCode);
        var companyDto = await companyUpdate.Content.ReadFromJsonAsync<CompanyProfileDto>();
        Assert.NotNull(companyDto);
        Assert.Equal("Horizon Infra Builders", companyDto.Name);
        Assert.Equal("INR", companyDto.Currency);

        // Create department and verify duplicate code returns 409
        var deptCreate = await client.PostAsJsonAsync("/api/v1/departments", new CreateDepartmentRequest
        {
            Code = "civil",
            Name = "Civil & Foundations",
            Description = "Structural concrete and excavation teams"
        });
        Assert.Equal(HttpStatusCode.Created, deptCreate.StatusCode);
        var deptDto = await deptCreate.Content.ReadFromJsonAsync<DepartmentDto>();
        Assert.NotNull(deptDto);
        Assert.Equal("CIVIL", deptDto.Code);

        var dupDept = await client.PostAsJsonAsync("/api/v1/departments", new CreateDepartmentRequest
        {
            Code = "CIVIL",
            Name = "Duplicate Civil"
        });
        Assert.Equal(HttpStatusCode.Conflict, dupDept.StatusCode);

        // Client account cannot be linked as an internal employee
        var clientEmployeeReject = await client.PostAsJsonAsync("/api/v1/employees", new CreateEmployeeRequest
        {
            EmployeeCode = "EMP-999",
            FullName = "External Client",
            Email = "ext@client.test",
            UserId = clientUser.User.Id,
            Designation = "Client Rep"
        });
        Assert.Equal(HttpStatusCode.BadRequest, clientEmployeeReject.StatusCode);

        // Create manager employee + linked worker employee
        var leadEmpResp = await client.PostAsJsonAsync("/api/v1/employees", new CreateEmployeeRequest
        {
            EmployeeCode = "EMP-101",
            FullName = "Meera Deshmukh",
            Email = "meera@wfh.test",
            DepartmentId = deptDto.Id,
            Designation = "Site Superintendent",
            WorkLocation = "North Substation",
            Skills = ["OSHA 30", "Concrete QA"],
            Availability = AvailabilityStatus.OnSite
        });
        Assert.Equal(HttpStatusCode.Created, leadEmpResp.StatusCode);
        var leadEmp = (await leadEmpResp.Content.ReadFromJsonAsync<EmployeeDto>(JsonOptions))!;

        var workerEmpResp = await client.PostAsJsonAsync("/api/v1/employees", new CreateEmployeeRequest
        {
            EmployeeCode = "EMP-102",
            FullName = "Karan Mehta",
            Email = "karan@wfh.test",
            DepartmentId = deptDto.Id,
            ManagerEmployeeId = leadEmp.Id,
            UserId = workerUser.User.Id,
            Designation = "Rigging Specialist",
            WorkLocation = "North Substation",
            Skills = ["Rigging", "Crane Signals"],
            Availability = AvailabilityStatus.Assigned
        });
        Assert.Equal(HttpStatusCode.Created, workerEmpResp.StatusCode);
        var workerEmp = (await workerEmpResp.Content.ReadFromJsonAsync<EmployeeDto>(JsonOptions))!;
        Assert.Equal("Meera Deshmukh", workerEmp.ManagerName);

        // Filter & search employees
        var pagedEmployees = await client.GetFromJsonAsync<PagedResult<EmployeeDto>>(
            $"/api/v1/employees?search=Rigging&departmentId={deptDto.Id}",
            JsonOptions);
        Assert.NotNull(pagedEmployees);
        Assert.Single(pagedEmployees.Items);
        Assert.Equal("EMP-102", pagedEmployees.Items[0].EmployeeCode);

        // Create two teams with lead, assign EMP-102 to both -> conflict on same team, warning on 2nd team
        var teamAResp = await client.PostAsJsonAsync("/api/v1/teams", new CreateTeamRequest
        {
            Name = "Structural Alpha",
            DepartmentId = deptDto.Id,
            TeamLeadEmployeeId = leadEmp.Id
        });
        Assert.Equal(HttpStatusCode.Created, teamAResp.StatusCode);
        var teamA = (await teamAResp.Content.ReadFromJsonAsync<TeamDto>(JsonOptions))!;

        var teamBResp = await client.PostAsJsonAsync("/api/v1/teams", new CreateTeamRequest
        {
            Name = "Foundation Beta",
            DepartmentId = deptDto.Id,
            TeamLeadEmployeeId = leadEmp.Id
        });
        var teamB = (await teamBResp.Content.ReadFromJsonAsync<TeamDto>(JsonOptions))!;

        var assign1 = await client.PostAsJsonAsync($"/api/v1/teams/{teamA.Id}/members", new AddTeamMemberRequest
        {
            EmployeeId = workerEmp.Id,
            RoleInTeam = "Lead Rigger",
            StartDate = new DateOnly(2026, 6, 1)
        });
        Assert.Equal(HttpStatusCode.Created, assign1.StatusCode);
        var assign1Body = (await assign1.Content.ReadFromJsonAsync<TeamMemberAssignmentResultDto>(JsonOptions))!;
        Assert.Null(assign1Body.WorkloadWarning);

        var assignDupSameTeam = await client.PostAsJsonAsync($"/api/v1/teams/{teamA.Id}/members", new AddTeamMemberRequest
        {
            EmployeeId = workerEmp.Id,
            RoleInTeam = "Duplicate",
            StartDate = new DateOnly(2026, 6, 10)
        });
        Assert.Equal(HttpStatusCode.Conflict, assignDupSameTeam.StatusCode);

        var assignConcurrentTeam = await client.PostAsJsonAsync($"/api/v1/teams/{teamB.Id}/members", new AddTeamMemberRequest
        {
            EmployeeId = workerEmp.Id,
            RoleInTeam = "Support Rigger",
            StartDate = new DateOnly(2026, 6, 5)
        });
        Assert.Equal(HttpStatusCode.Created, assignConcurrentTeam.StatusCode);
        var concurrentBody = (await assignConcurrentTeam.Content.ReadFromJsonAsync<TeamMemberAssignmentResultDto>(JsonOptions))!;
        Assert.NotNull(concurrentBody.WorkloadWarning);
        Assert.Contains("Structural Alpha", concurrentBody.WorkloadWarning);

        // End membership and soft-deactivate employee preserving historical record
        var endResp = await client.PatchAsJsonAsync(
            $"/api/v1/teams/{teamA.Id}/members/{assign1Body.Member.Id}/end",
            new EndTeamMemberRequest { EndDate = new DateOnly(2026, 6, 20) });
        Assert.Equal(HttpStatusCode.OK, endResp.StatusCode);
        var endedMember = (await endResp.Content.ReadFromJsonAsync<TeamMemberDto>(JsonOptions))!;
        Assert.Equal(new DateOnly(2026, 6, 20), endedMember.EndDate);

        var deactivateResp = await client.PatchAsJsonAsync(
            $"/api/v1/employees/{workerEmp.Id}/status",
            new UpdateEmployeeStatusRequest { IsActive = false });
        Assert.Equal(HttpStatusCode.OK, deactivateResp.StatusCode);
        var deactivated = (await deactivateResp.Content.ReadFromJsonAsync<EmployeeDto>(JsonOptions))!;
        Assert.Equal(EmploymentStatus.Inactive, deactivated.EmploymentStatus);
        Assert.Equal(AvailabilityStatus.Unavailable, deactivated.Availability);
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
        var dbName = $"workforce-test-{Guid.NewGuid():N}";

        return new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Production");
            builder.ConfigureAppConfiguration((_, config) =>
            {
                config.AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["ConnectionStrings:DefaultConnection"] = "Host=localhost;Database=workforce_test",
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

using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using WorkForceHub.Application.Common;
using WorkForceHub.Application.Features.Employees;
using WorkForceHub.Domain.Entities;
using WorkForceHub.Domain.Enums;
using WorkForceHub.Infrastructure.Identity;
using WorkForceHub.Infrastructure.Persistence;

namespace WorkForceHub.Infrastructure.Services;

public sealed class EmployeeService(
    ApplicationDbContext dbContext,
    UserManager<ApplicationUser> userManager,
    ILogger<EmployeeService> logger) : IEmployeeService
{
    public async Task<PagedResult<EmployeeDto>> ListAsync(
        EmployeeQueryParams query,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var (safePage, safeSize) = PagedResult<EmployeeDto>.Normalize(query.Page, query.PageSize);

        var baseQuery = dbContext.Employees
            .AsNoTracking()
            .Where(e => e.CompanyId == company.Id);

        if (query.DepartmentId.HasValue)
        {
            baseQuery = baseQuery.Where(e => e.DepartmentId == query.DepartmentId.Value);
        }

        if (query.EmploymentStatus.HasValue)
        {
            baseQuery = baseQuery.Where(e => e.EmploymentStatus == query.EmploymentStatus.Value);
        }

        if (query.Availability.HasValue)
        {
            baseQuery = baseQuery.Where(e => e.Availability == query.Availability.Value);
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLowerInvariant();
            baseQuery = baseQuery.Where(e =>
                e.FullName.ToLower().Contains(term) ||
                e.EmployeeCode.ToLower().Contains(term) ||
                e.Email.ToLower().Contains(term) ||
                e.Designation.ToLower().Contains(term) ||
                e.Skills.ToLower().Contains(term) ||
                (e.WorkLocation != null && e.WorkLocation.ToLower().Contains(term)));
        }

        var descending = string.Equals(query.SortDir, "desc", StringComparison.OrdinalIgnoreCase);
        var sortedQuery = (query.SortBy ?? "fullName").Trim().ToLowerInvariant() switch
        {
            "employeecode" => descending
                ? baseQuery.OrderByDescending(e => e.EmployeeCode)
                : baseQuery.OrderBy(e => e.EmployeeCode),
            "designation" => descending
                ? baseQuery.OrderByDescending(e => e.Designation)
                : baseQuery.OrderBy(e => e.Designation),
            "hiredatutc" => descending
                ? baseQuery.OrderByDescending(e => e.HiredAtUtc)
                : baseQuery.OrderBy(e => e.HiredAtUtc),
            "employmentstatus" => descending
                ? baseQuery.OrderByDescending(e => e.EmploymentStatus)
                : baseQuery.OrderBy(e => e.EmploymentStatus),
            _ => descending
                ? baseQuery.OrderByDescending(e => e.FullName)
                : baseQuery.OrderBy(e => e.FullName)
        };

        var totalCount = await baseQuery.CountAsync(cancellationToken);
        var employees = await sortedQuery
            .Skip((safePage - 1) * safeSize)
            .Take(safeSize)
            .ToListAsync(cancellationToken);

        var items = await MapEmployeesAsync(employees, cancellationToken);
        return new PagedResult<EmployeeDto>(items, safePage, safeSize, totalCount);
    }

    public async Task<OrganizationHierarchyDto> GetHierarchyAsync(CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var today = DateOnly.FromDateTime(DateTime.UtcNow);

        var departments = await dbContext.Departments
            .AsNoTracking()
            .Where(d => d.CompanyId == company.Id && d.IsActive)
            .OrderBy(d => d.Name)
            .ToListAsync(cancellationToken);

        var employees = await dbContext.Employees
            .AsNoTracking()
            .Where(e => e.CompanyId == company.Id && e.EmploymentStatus != EmploymentStatus.Inactive)
            .OrderBy(e => e.FullName)
            .ToListAsync(cancellationToken);

        var teams = await dbContext.Teams
            .AsNoTracking()
            .Where(t => t.CompanyId == company.Id && t.IsActive)
            .OrderBy(t => t.Name)
            .ToListAsync(cancellationToken);

        var teamIds = teams.Select(t => t.Id).ToArray();
        var activeMembers = teamIds.Length == 0
            ? []
            : await dbContext.TeamMembers
                .AsNoTracking()
                .Where(tm => teamIds.Contains(tm.TeamId) && (tm.EndDate == null || tm.EndDate >= today))
                .ToListAsync(cancellationToken);

        var linkedUserIds = employees
            .Where(e => e.UserId.HasValue)
            .Select(e => e.UserId!.Value)
            .Distinct()
            .ToArray();

        var rolesByUserId = linkedUserIds.Length == 0
            ? []
            : (await (from ur in dbContext.UserRoles.AsNoTracking()
                      join r in dbContext.Roles.AsNoTracking() on ur.RoleId equals r.Id
                      where linkedUserIds.Contains(ur.UserId)
                      select new { ur.UserId, r.Name })
                .ToListAsync(cancellationToken))
                .GroupBy(x => x.UserId)
                .ToDictionary(
                    g => g.Key,
                    g => g.Select(x => x.Name).FirstOrDefault(n => !string.IsNullOrWhiteSpace(n)));

        var employeeById = employees.ToDictionary(e => e.Id);
        var activeEmployeeIds = employees.Select(e => e.Id).ToHashSet();

        var activeTeamCountByEmployee = activeMembers
            .GroupBy(tm => tm.EmployeeId)
            .ToDictionary(g => g.Key, g => g.Select(tm => tm.TeamId).Distinct().Count());

        var activeMembersByTeam = activeMembers
            .Where(tm => activeEmployeeIds.Contains(tm.EmployeeId))
            .GroupBy(tm => tm.TeamId)
            .ToDictionary(g => g.Key, g => g.Select(tm => tm.EmployeeId).Distinct().ToArray());

        var directReportsByManager = employees
            .Where(e => e.ManagerEmployeeId.HasValue && activeEmployeeIds.Contains(e.ManagerEmployeeId.Value))
            .GroupBy(e => e.ManagerEmployeeId!.Value)
            .ToDictionary(g => g.Key, g => g.Select(e => e.Id).ToArray());

        var teamsByLead = teams
            .Where(t => t.TeamLeadEmployeeId.HasValue)
            .GroupBy(t => t.TeamLeadEmployeeId!.Value)
            .ToDictionary(g => g.Key, g => g.ToArray());

        string? ResolveRole(Employee emp) =>
            emp.UserId.HasValue && rolesByUserId.TryGetValue(emp.UserId.Value, out var role)
                ? role
                : null;

        bool IsProjectManager(Employee emp)
        {
            var role = ResolveRole(emp);
            return string.Equals(role, AppRoles.ProjectManager, StringComparison.Ordinal) ||
                   (role is null && emp.Designation.Contains("project manager", StringComparison.OrdinalIgnoreCase));
        }

        bool IsSupervisorCandidate(Employee emp)
        {
            var role = ResolveRole(emp);
            if (string.Equals(role, AppRoles.Supervisor, StringComparison.Ordinal))
            {
                return true;
            }

            return teamsByLead.ContainsKey(emp.Id) ||
                   directReportsByManager.ContainsKey(emp.Id) ||
                   (role is null && emp.Designation.Contains("supervisor", StringComparison.OrdinalIgnoreCase));
        }

        var admins = await (from ur in dbContext.UserRoles.AsNoTracking()
                            join r in dbContext.Roles.AsNoTracking() on ur.RoleId equals r.Id
                            join u in dbContext.Users.AsNoTracking() on ur.UserId equals u.Id
                            where r.Name == AppRoles.CompanyAdmin && u.IsActive
                            orderby u.FullName
                            select new AdminNodeDto(u.Id, u.FullName, u.Email ?? string.Empty))
            .ToListAsync(cancellationToken);

        DepartmentHierarchyDto BuildDepartmentDto(Guid? deptId, string code, string name, IReadOnlyList<Employee> deptEmployees)
        {
            var deptTeams = teams.Where(t => t.DepartmentId == deptId).ToArray();
            var supervisors = deptEmployees
                .Where(IsSupervisorCandidate)
                .Select(sup =>
                {
                    var directIds = directReportsByManager.TryGetValue(sup.Id, out var dr) ? dr : [];
                    var ledTeams = teamsByLead.TryGetValue(sup.Id, out var lt) ? lt : [];
                    var teamMemberIds = ledTeams
                        .SelectMany(t => activeMembersByTeam.TryGetValue(t.Id, out var mids) ? mids : [])
                        .Where(mid => mid != sup.Id)
                        .Distinct()
                        .ToArray();
                    var underIds = directIds.Union(teamMemberIds).ToArray();
                    var totalUnique = underIds.Length;
                    var managerName = sup.ManagerEmployeeId.HasValue && employeeById.TryGetValue(sup.ManagerEmployeeId.Value, out var mgr)
                        ? mgr.FullName
                        : null;

                    var teamSummaries = ledTeams
                        .Select(t => new SupervisorTeamSummaryDto(
                            t.Id,
                            t.Name,
                            activeMembersByTeam.TryGetValue(t.Id, out var mids) ? mids.Length : 0))
                        .ToArray();

                    var underBriefs = underIds
                        .Where(employeeById.ContainsKey)
                        .Select(uid =>
                        {
                            var emp = employeeById[uid];
                            var empMgrName = emp.ManagerEmployeeId.HasValue && employeeById.TryGetValue(emp.ManagerEmployeeId.Value, out var em)
                                ? em.FullName
                                : null;
                            return new EmployeeBriefDto(
                                emp.Id,
                                emp.EmployeeCode,
                                emp.FullName,
                                emp.Designation,
                                ResolveRole(emp),
                                emp.ManagerEmployeeId,
                                empMgrName,
                                emp.Availability,
                                activeTeamCountByEmployee.TryGetValue(emp.Id, out var c) ? c : 0);
                        })
                        .OrderBy(e => e.FullName)
                        .ToArray();

                    return new SupervisorSummaryDto(
                        sup.Id,
                        sup.EmployeeCode,
                        sup.FullName,
                        sup.Designation,
                        ResolveRole(sup),
                        sup.ManagerEmployeeId,
                        managerName,
                        directIds.Length,
                        teamMemberIds.Length,
                        totalUnique,
                        teamSummaries,
                        underBriefs);
                })
                .OrderByDescending(s => s.TotalEmployeesUnderSupervisor)
                .ThenBy(s => s.FullName)
                .ToArray();

            var briefs = deptEmployees
                .Select(emp =>
                {
                    var managerName = emp.ManagerEmployeeId.HasValue && employeeById.TryGetValue(emp.ManagerEmployeeId.Value, out var mgr)
                        ? mgr.FullName
                        : null;

                    return new EmployeeBriefDto(
                        emp.Id,
                        emp.EmployeeCode,
                        emp.FullName,
                        emp.Designation,
                        ResolveRole(emp),
                        emp.ManagerEmployeeId,
                        managerName,
                        emp.Availability,
                        activeTeamCountByEmployee.TryGetValue(emp.Id, out var cnt) ? cnt : 0);
                })
                .ToArray();

            var pmCount = deptEmployees.Count(IsProjectManager);
            var supCount = deptEmployees.Count(e => string.Equals(ResolveRole(e), AppRoles.Supervisor, StringComparison.Ordinal) || teamsByLead.ContainsKey(e.Id));

            return new DepartmentHierarchyDto(
                deptId,
                code,
                name,
                deptEmployees.Count,
                pmCount,
                supCount,
                deptTeams.Length,
                supervisors,
                briefs);
        }

        var departmentDtos = departments
            .Select(d =>
            {
                var deptEmps = employees.Where(e => e.DepartmentId == d.Id).ToArray();
                return BuildDepartmentDto(d.Id, d.Code, d.Name, deptEmps);
            })
            .ToList();

        var unassignedEmps = employees.Where(e => !e.DepartmentId.HasValue).ToArray();
        if (unassignedEmps.Length > 0)
        {
            departmentDtos.Add(BuildDepartmentDto(null, "UNASSIGNED", "Unassigned Department", unassignedEmps));
        }

        return new OrganizationHierarchyDto(
            admins,
            employees.Count,
            employees.Count(IsProjectManager),
            employees.Count(e => string.Equals(ResolveRole(e), AppRoles.Supervisor, StringComparison.Ordinal) || teamsByLead.ContainsKey(e.Id)),
            unassignedEmps.Length,
            departmentDtos);
    }

    public async Task<Result<EmployeeDto>> GetByIdAsync(Guid id, CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var employee = await dbContext.Employees
            .AsNoTracking()
            .SingleOrDefaultAsync(e => e.Id == id && e.CompanyId == company.Id, cancellationToken);

        if (employee is null)
        {
            return Result<EmployeeDto>.NotFound("Employee not found.");
        }

        var mapped = await MapEmployeesAsync([employee], cancellationToken);
        return Result<EmployeeDto>.Success(mapped[0]);
    }

    public async Task<Result<EmployeeDto>> CreateAsync(
        CreateEmployeeRequest request,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var isAdmin = roles.Contains(AppRoles.CompanyAdmin, StringComparer.Ordinal);

        if (!isAdmin && request.UserId.HasValue)
        {
            var targetUser = await userManager.FindByIdAsync(request.UserId.Value.ToString());
            if (targetUser is not null)
            {
                var targetRoles = await userManager.GetRolesAsync(targetUser);
                if (targetRoles.Contains(AppRoles.CompanyAdmin, StringComparer.Ordinal))
                {
                    return Result<EmployeeDto>.Forbidden("Project managers cannot link or manage CompanyAdmin accounts.");
                }
            }
        }

        var effectiveManagerId = request.ManagerEmployeeId;
        if (!isAdmin && !effectiveManagerId.HasValue)
        {
            effectiveManagerId = await dbContext.Employees
                .AsNoTracking()
                .Where(e => e.CompanyId == company.Id && e.UserId == currentUserId && e.EmploymentStatus != EmploymentStatus.Inactive)
                .Select(e => (Guid?)e.Id)
                .FirstOrDefaultAsync(cancellationToken);
        }

        var validation = await ValidateEmployeeInputsAsync(
            company.Id,
            employeeId: null,
            request.EmployeeCode,
            request.Email,
            request.DepartmentId,
            effectiveManagerId,
            request.UserId,
            cancellationToken);

        if (validation.IsFailure)
        {
            return Result<EmployeeDto>.Failure(validation.Error!);
        }

        Employee employee;
        try
        {
            employee = Employee.Create(
                company.Id,
                request.EmployeeCode,
                request.FullName,
                request.Email,
                request.Phone,
                request.DepartmentId,
                effectiveManagerId,
                request.UserId,
                request.Designation,
                request.WorkLocation,
                request.Skills,
                request.Availability,
                DateTimeOffset.UtcNow);
        }
        catch (ArgumentException ex)
        {
            return Result<EmployeeDto>.Validation(ex.Message);
        }

        dbContext.Employees.Add(employee);
        await dbContext.SaveChangesAsync(cancellationToken);

        logger.LogInformation("Created employee {EmployeeId} ({Code}).", employee.Id, employee.EmployeeCode);
        var mapped = await MapEmployeesAsync([employee], cancellationToken);
        return Result<EmployeeDto>.Success(mapped[0]);
    }

    public async Task<Result<EmployeeDto>> UpdateAsync(
        Guid id,
        UpdateEmployeeRequest request,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var employee = await dbContext.Employees
            .SingleOrDefaultAsync(e => e.Id == id && e.CompanyId == company.Id, cancellationToken);

        if (employee is null)
        {
            return Result<EmployeeDto>.NotFound("Employee not found.");
        }

        var isAdmin = roles.Contains(AppRoles.CompanyAdmin, StringComparer.Ordinal);
        if (!isAdmin)
        {
            if (employee.UserId.HasValue)
            {
                var existingUser = await userManager.FindByIdAsync(employee.UserId.Value.ToString());
                if (existingUser is not null &&
                    (await userManager.GetRolesAsync(existingUser)).Contains(AppRoles.CompanyAdmin, StringComparer.Ordinal))
                {
                    return Result<EmployeeDto>.Forbidden("Project managers cannot modify CompanyAdmin employee records.");
                }
            }

            if (request.UserId.HasValue)
            {
                var targetUser = await userManager.FindByIdAsync(request.UserId.Value.ToString());
                if (targetUser is not null &&
                    (await userManager.GetRolesAsync(targetUser)).Contains(AppRoles.CompanyAdmin, StringComparer.Ordinal))
                {
                    return Result<EmployeeDto>.Forbidden("Project managers cannot link CompanyAdmin accounts.");
                }
            }
        }

        var effectiveManagerId = request.ManagerEmployeeId;
        if (!isAdmin && !effectiveManagerId.HasValue)
        {
            effectiveManagerId = employee.ManagerEmployeeId ?? await dbContext.Employees
                .AsNoTracking()
                .Where(e => e.CompanyId == company.Id && e.UserId == currentUserId && e.EmploymentStatus != EmploymentStatus.Inactive && e.Id != id)
                .Select(e => (Guid?)e.Id)
                .FirstOrDefaultAsync(cancellationToken);
        }

        var validation = await ValidateEmployeeInputsAsync(
            company.Id,
            employeeId: id,
            request.EmployeeCode,
            request.Email,
            request.DepartmentId,
            effectiveManagerId,
            request.UserId,
            cancellationToken);

        if (validation.IsFailure)
        {
            return Result<EmployeeDto>.Failure(validation.Error!);
        }

        try
        {
            employee.UpdateProfile(
                request.EmployeeCode,
                request.FullName,
                request.Email,
                request.Phone,
                request.DepartmentId,
                effectiveManagerId,
                request.UserId,
                request.Designation,
                request.WorkLocation,
                request.Skills,
                request.Availability,
                DateTimeOffset.UtcNow);
        }
        catch (ArgumentException ex)
        {
            return Result<EmployeeDto>.Validation(ex.Message);
        }

        await dbContext.SaveChangesAsync(cancellationToken);

        var mapped = await MapEmployeesAsync([employee], cancellationToken);
        return Result<EmployeeDto>.Success(mapped[0]);
    }

    public async Task<Result<EmployeeDto>> UpdateStatusAsync(
        Guid id,
        UpdateEmployeeStatusRequest request,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var employee = await dbContext.Employees
            .SingleOrDefaultAsync(e => e.Id == id && e.CompanyId == company.Id, cancellationToken);

        if (employee is null)
        {
            return Result<EmployeeDto>.NotFound("Employee not found.");
        }

        var now = DateTimeOffset.UtcNow;
        if (request.IsActive)
        {
            employee.Activate(request.Availability, now);
        }
        else
        {
            employee.Deactivate(now);
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        logger.LogInformation("Updated employee {EmployeeId} active status to {IsActive}.", employee.Id, request.IsActive);

        var mapped = await MapEmployeesAsync([employee], cancellationToken);
        return Result<EmployeeDto>.Success(mapped[0]);
    }

    public async Task<Result<SyncAccountsResultDto>> SyncAccountsAsync(CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var now = DateTimeOffset.UtcNow;

        var existingEmployees = await dbContext.Employees
            .AsNoTracking()
            .Where(e => e.CompanyId == company.Id)
            .Select(e => new { e.UserId, e.Email, e.EmployeeCode })
            .ToListAsync(cancellationToken);

        var linkedUserIds = existingEmployees
            .Where(e => e.UserId.HasValue)
            .Select(e => e.UserId!.Value)
            .ToHashSet();
        var usedEmails = existingEmployees
            .Select(e => e.Email.ToLowerInvariant())
            .ToHashSet(StringComparer.OrdinalIgnoreCase);
        var usedCodes = existingEmployees
            .Select(e => e.EmployeeCode.ToUpperInvariant())
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        var usersWithRoles = await (from u in dbContext.Users.AsNoTracking()
                                    join ur in dbContext.UserRoles.AsNoTracking() on u.Id equals ur.UserId
                                    join r in dbContext.Roles.AsNoTracking() on ur.RoleId equals r.Id
                                    where u.IsActive &&
                                          (r.Name == AppRoles.ProjectManager ||
                                           r.Name == AppRoles.Supervisor ||
                                           r.Name == AppRoles.Worker)
                                    orderby r.Name, u.FullName
                                    select new
                                    {
                                        u.Id,
                                        u.FullName,
                                        u.Email,
                                        RoleName = r.Name!
                                    })
            .ToListAsync(cancellationToken);

        string NextCode(string prefix)
        {
            var seq = 1;
            string code;
            do
            {
                code = $"{prefix}-{seq:000}";
                seq++;
            } while (usedCodes.Contains(code));

            usedCodes.Add(code);
            return code;
        }

        var created = new List<Employee>();
        foreach (var account in usersWithRoles.GroupBy(x => x.Id).Select(g => g.First()))
        {
            var normalizedEmail = (account.Email ?? string.Empty).Trim().ToLowerInvariant();
            if (string.IsNullOrWhiteSpace(normalizedEmail) ||
                linkedUserIds.Contains(account.Id) ||
                usedEmails.Contains(normalizedEmail))
            {
                continue;
            }

            var (prefix, designation) = account.RoleName switch
            {
                AppRoles.ProjectManager => ("PM", "Project Manager"),
                AppRoles.Supervisor => ("SUP", "Site Supervisor"),
                _ => ("EMP", "Field Worker")
            };

            var emp = Employee.Create(
                company.Id,
                NextCode(prefix),
                account.FullName,
                normalizedEmail,
                phone: null,
                departmentId: null,
                managerEmployeeId: null,
                userId: account.Id,
                designation: designation,
                workLocation: null,
                skills: [],
                availability: AvailabilityStatus.Available,
                utcNow: now);

            dbContext.Employees.Add(emp);
            created.Add(emp);
            linkedUserIds.Add(account.Id);
            usedEmails.Add(normalizedEmail);
        }

        if (created.Count > 0)
        {
            await dbContext.SaveChangesAsync(cancellationToken);
            logger.LogInformation("Synced {Count} registered user account(s) into employee directory.", created.Count);
        }

        var mapped = await MapEmployeesAsync(created, cancellationToken);
        return Result<SyncAccountsResultDto>.Success(new SyncAccountsResultDto(created.Count, mapped));
    }

    private async Task<Result> ValidateEmployeeInputsAsync(
        Guid companyId,
        Guid? employeeId,
        string code,
        string email,
        Guid? departmentId,
        Guid? managerEmployeeId,
        Guid? userId,
        CancellationToken cancellationToken)
    {
        var normalizedCode = code.Trim().ToUpperInvariant();
        var duplicateCode = await dbContext.Employees
            .AsNoTracking()
            .AnyAsync(
                e => e.CompanyId == companyId && e.EmployeeCode == normalizedCode && e.Id != employeeId,
                cancellationToken);

        if (duplicateCode)
        {
            return Result.Conflict($"Employee code '{normalizedCode}' already exists.");
        }

        var normalizedEmail = email.Trim().ToLowerInvariant();
        var duplicateEmail = await dbContext.Employees
            .AsNoTracking()
            .AnyAsync(
                e => e.CompanyId == companyId && e.Email == normalizedEmail && e.Id != employeeId,
                cancellationToken);

        if (duplicateEmail)
        {
            return Result.Conflict($"An employee with email '{normalizedEmail}' already exists.");
        }

        if (departmentId.HasValue)
        {
            var dept = await dbContext.Departments
                .AsNoTracking()
                .SingleOrDefaultAsync(d => d.Id == departmentId.Value && d.CompanyId == companyId, cancellationToken);

            if (dept is null)
            {
                return Result.Validation("Selected department does not exist.");
            }
        }

        if (managerEmployeeId.HasValue)
        {
            if (employeeId.HasValue && managerEmployeeId.Value == employeeId.Value)
            {
                return Result.Validation("An employee cannot report to themselves.");
            }

            var manager = await dbContext.Employees
                .AsNoTracking()
                .SingleOrDefaultAsync(e => e.Id == managerEmployeeId.Value && e.CompanyId == companyId, cancellationToken);

            if (manager is null || manager.EmploymentStatus == EmploymentStatus.Inactive)
            {
                return Result.Validation("Selected reporting manager does not exist or is inactive.");
            }
        }

        if (userId.HasValue)
        {
            var linkedOther = await dbContext.Employees
                .AsNoTracking()
                .AnyAsync(e => e.UserId == userId.Value && e.Id != employeeId, cancellationToken);

            if (linkedOther)
            {
                return Result.Conflict("Selected user account is already linked to another employee record.");
            }

            var user = await userManager.FindByIdAsync(userId.Value.ToString());
            if (user is null)
            {
                return Result.Validation("Selected user account does not exist.");
            }

            var roles = await userManager.GetRolesAsync(user);
            if (roles.Contains(AppRoles.Client, StringComparer.Ordinal))
            {
                return Result.Validation("Client accounts cannot be linked as internal employees.");
            }
        }

        return Result.Success();
    }

    private async Task<IReadOnlyList<EmployeeDto>> MapEmployeesAsync(
        IReadOnlyList<Employee> employees,
        CancellationToken cancellationToken)
    {
        if (employees.Count == 0)
        {
            return [];
        }

        var deptIds = employees
            .Where(e => e.DepartmentId.HasValue)
            .Select(e => e.DepartmentId!.Value)
            .Distinct()
            .ToArray();

        var managerIds = employees
            .Where(e => e.ManagerEmployeeId.HasValue)
            .Select(e => e.ManagerEmployeeId!.Value)
            .Distinct()
            .ToArray();

        var employeeIds = employees.Select(e => e.Id).ToArray();
        var today = DateOnly.FromDateTime(DateTime.UtcNow);

        var departments = deptIds.Length == 0
            ? new Dictionary<Guid, string>()
            : await dbContext.Departments
                .AsNoTracking()
                .Where(d => deptIds.Contains(d.Id))
                .ToDictionaryAsync(d => d.Id, d => d.Name, cancellationToken);

        var managers = managerIds.Length == 0
            ? new Dictionary<Guid, string>()
            : await dbContext.Employees
                .AsNoTracking()
                .Where(m => managerIds.Contains(m.Id))
                .ToDictionaryAsync(m => m.Id, m => m.FullName, cancellationToken);

        var activeMemberships = await dbContext.TeamMembers
            .AsNoTracking()
            .Where(tm => employeeIds.Contains(tm.EmployeeId) &&
                         tm.StartDate <= today &&
                         (tm.EndDate == null || tm.EndDate >= today))
            .GroupBy(tm => tm.EmployeeId)
            .Select(g => new { EmployeeId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.EmployeeId, x => x.Count, cancellationToken);

        var linkedUserIds = employees
            .Where(e => e.UserId.HasValue)
            .Select(e => e.UserId!.Value)
            .Distinct()
            .ToArray();

        var rolesByUserId = linkedUserIds.Length == 0
            ? new Dictionary<Guid, string?>()
            : (await (from ur in dbContext.UserRoles.AsNoTracking()
                      join r in dbContext.Roles.AsNoTracking() on ur.RoleId equals r.Id
                      where linkedUserIds.Contains(ur.UserId)
                      select new { ur.UserId, r.Name })
                .ToListAsync(cancellationToken))
                .GroupBy(x => x.UserId)
                .ToDictionary(
                    g => g.Key,
                    g => g.Select(x => x.Name).FirstOrDefault(n => !string.IsNullOrWhiteSpace(n)));

        return employees.Select(e => new EmployeeDto(
            e.Id,
            e.CompanyId,
            e.UserId,
            e.UserId.HasValue && rolesByUserId.TryGetValue(e.UserId.Value, out var role) ? role : null,
            e.EmployeeCode,
            e.FullName,
            e.Email,
            e.Phone,
            e.DepartmentId,
            e.DepartmentId.HasValue ? departments.GetValueOrDefault(e.DepartmentId.Value) : null,
            e.ManagerEmployeeId,
            e.ManagerEmployeeId.HasValue ? managers.GetValueOrDefault(e.ManagerEmployeeId.Value) : null,
            e.Designation,
            e.WorkLocation,
            e.GetSkillList(),
            e.EmploymentStatus,
            e.Availability,
            activeMemberships.GetValueOrDefault(e.Id, 0),
            e.HiredAtUtc,
            e.DeactivatedAtUtc,
            e.UpdatedAtUtc)).ToList();
    }
}

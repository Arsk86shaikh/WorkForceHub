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
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);

        var validation = await ValidateEmployeeInputsAsync(
            company.Id,
            employeeId: null,
            request.EmployeeCode,
            request.Email,
            request.DepartmentId,
            request.ManagerEmployeeId,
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
                request.ManagerEmployeeId,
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
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var employee = await dbContext.Employees
            .SingleOrDefaultAsync(e => e.Id == id && e.CompanyId == company.Id, cancellationToken);

        if (employee is null)
        {
            return Result<EmployeeDto>.NotFound("Employee not found.");
        }

        var validation = await ValidateEmployeeInputsAsync(
            company.Id,
            employeeId: id,
            request.EmployeeCode,
            request.Email,
            request.DepartmentId,
            request.ManagerEmployeeId,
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
                request.ManagerEmployeeId,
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

        return employees.Select(e => new EmployeeDto(
            e.Id,
            e.CompanyId,
            e.UserId,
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

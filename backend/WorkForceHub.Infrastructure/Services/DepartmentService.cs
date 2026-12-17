using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using WorkForceHub.Application.Common;
using WorkForceHub.Application.Features.Departments;
using WorkForceHub.Domain.Entities;
using WorkForceHub.Domain.Enums;
using WorkForceHub.Infrastructure.Persistence;

namespace WorkForceHub.Infrastructure.Services;

public sealed class DepartmentService(
    ApplicationDbContext dbContext,
    ILogger<DepartmentService> logger) : IDepartmentService
{
    public async Task<IReadOnlyList<DepartmentDto>> ListAsync(
        bool includeInactive,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);

        var query = dbContext.Departments
            .AsNoTracking()
            .Where(d => d.CompanyId == company.Id);

        if (!includeInactive)
        {
            query = query.Where(d => d.IsActive);
        }

        var departments = await query
            .OrderBy(d => d.Name)
            .ToListAsync(cancellationToken);

        var deptIds = departments.Select(d => d.Id).ToArray();
        var employeeCounts = await dbContext.Employees
            .AsNoTracking()
            .Where(e => e.DepartmentId != null &&
                        deptIds.Contains(e.DepartmentId.Value) &&
                        e.EmploymentStatus != EmploymentStatus.Inactive)
            .GroupBy(e => e.DepartmentId!.Value)
            .Select(g => new { DepartmentId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.DepartmentId, x => x.Count, cancellationToken);

        return departments
            .Select(d => ToDto(d, employeeCounts.GetValueOrDefault(d.Id, 0)))
            .ToList();
    }

    public async Task<Result<DepartmentDto>> CreateAsync(
        CreateDepartmentRequest request,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var normalizedCode = request.Code.Trim().ToUpperInvariant();

        var exists = await dbContext.Departments
            .AsNoTracking()
            .AnyAsync(d => d.CompanyId == company.Id && d.Code == normalizedCode, cancellationToken);

        if (exists)
        {
            return Result<DepartmentDto>.Conflict($"Department code '{normalizedCode}' already exists.");
        }

        var department = Department.Create(
            company.Id,
            normalizedCode,
            request.Name,
            request.Description,
            DateTimeOffset.UtcNow);

        dbContext.Departments.Add(department);
        await dbContext.SaveChangesAsync(cancellationToken);
        logger.LogInformation("Created department {DepartmentId} ({Code}).", department.Id, department.Code);
        return Result<DepartmentDto>.Success(ToDto(department, 0));
    }

    public async Task<Result<DepartmentDto>> UpdateAsync(
        Guid id,
        UpdateDepartmentRequest request,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var department = await dbContext.Departments
            .SingleOrDefaultAsync(d => d.Id == id && d.CompanyId == company.Id, cancellationToken);

        if (department is null)
        {
            return Result<DepartmentDto>.NotFound("Department not found.");
        }

        var normalizedCode = request.Code.Trim().ToUpperInvariant();
        var duplicate = await dbContext.Departments
            .AsNoTracking()
            .AnyAsync(
                d => d.CompanyId == company.Id && d.Code == normalizedCode && d.Id != id,
                cancellationToken);

        if (duplicate)
        {
            return Result<DepartmentDto>.Conflict($"Department code '{normalizedCode}' is already in use.");
        }

        department.Update(normalizedCode, request.Name, request.Description, DateTimeOffset.UtcNow);
        await dbContext.SaveChangesAsync(cancellationToken);

        var count = await CountActiveEmployeesAsync(department.Id, cancellationToken);
        return Result<DepartmentDto>.Success(ToDto(department, count));
    }

    public async Task<Result<DepartmentDto>> UpdateStatusAsync(
        Guid id,
        UpdateDepartmentStatusRequest request,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var department = await dbContext.Departments
            .SingleOrDefaultAsync(d => d.Id == id && d.CompanyId == company.Id, cancellationToken);

        if (department is null)
        {
            return Result<DepartmentDto>.NotFound("Department not found.");
        }

        department.SetActive(request.IsActive, DateTimeOffset.UtcNow);
        await dbContext.SaveChangesAsync(cancellationToken);

        var count = await CountActiveEmployeesAsync(department.Id, cancellationToken);
        return Result<DepartmentDto>.Success(ToDto(department, count));
    }

    private Task<int> CountActiveEmployeesAsync(Guid departmentId, CancellationToken cancellationToken) =>
        dbContext.Employees
            .AsNoTracking()
            .CountAsync(
                e => e.DepartmentId == departmentId && e.EmploymentStatus != EmploymentStatus.Inactive,
                cancellationToken);

    private static DepartmentDto ToDto(Department dept, int activeEmployees) => new(
        dept.Id,
        dept.CompanyId,
        dept.Code,
        dept.Name,
        dept.Description,
        dept.IsActive,
        activeEmployees,
        dept.CreatedAtUtc,
        dept.UpdatedAtUtc);
}

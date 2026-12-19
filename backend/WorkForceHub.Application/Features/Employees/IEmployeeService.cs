using WorkForceHub.Application.Common;

namespace WorkForceHub.Application.Features.Employees;

public interface IEmployeeService
{
    Task<PagedResult<EmployeeDto>> ListAsync(EmployeeQueryParams query, CancellationToken cancellationToken);
    Task<OrganizationHierarchyDto> GetHierarchyAsync(CancellationToken cancellationToken);
    Task<Result<EmployeeDto>> GetByIdAsync(Guid id, CancellationToken cancellationToken);
    Task<Result<EmployeeDto>> CreateAsync(
        CreateEmployeeRequest request,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken);
    Task<Result<EmployeeDto>> UpdateAsync(
        Guid id,
        UpdateEmployeeRequest request,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken);
    Task<Result<EmployeeDto>> UpdateStatusAsync(Guid id, UpdateEmployeeStatusRequest request, CancellationToken cancellationToken);
    Task<Result<SyncAccountsResultDto>> SyncAccountsAsync(CancellationToken cancellationToken);
}

using WorkForceHub.Application.Common;

namespace WorkForceHub.Application.Features.Employees;

public interface IEmployeeService
{
    Task<PagedResult<EmployeeDto>> ListAsync(EmployeeQueryParams query, CancellationToken cancellationToken);
    Task<Result<EmployeeDto>> GetByIdAsync(Guid id, CancellationToken cancellationToken);
    Task<Result<EmployeeDto>> CreateAsync(CreateEmployeeRequest request, CancellationToken cancellationToken);
    Task<Result<EmployeeDto>> UpdateAsync(Guid id, UpdateEmployeeRequest request, CancellationToken cancellationToken);
    Task<Result<EmployeeDto>> UpdateStatusAsync(Guid id, UpdateEmployeeStatusRequest request, CancellationToken cancellationToken);
}

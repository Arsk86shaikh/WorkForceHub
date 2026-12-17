using WorkForceHub.Application.Common;

namespace WorkForceHub.Application.Features.Departments;

public interface IDepartmentService
{
    Task<IReadOnlyList<DepartmentDto>> ListAsync(bool includeInactive, CancellationToken cancellationToken);
    Task<Result<DepartmentDto>> CreateAsync(CreateDepartmentRequest request, CancellationToken cancellationToken);
    Task<Result<DepartmentDto>> UpdateAsync(Guid id, UpdateDepartmentRequest request, CancellationToken cancellationToken);
    Task<Result<DepartmentDto>> UpdateStatusAsync(Guid id, UpdateDepartmentStatusRequest request, CancellationToken cancellationToken);
}

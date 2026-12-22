using WorkForceHub.Application.Common;

namespace WorkForceHub.Application.Features.Tasks;

/// <summary>
/// Manages project-scoped tasks, eligible member assignment, Kanban status transitions, and deletion.
/// </summary>
public interface ITaskService
{
    Task<PagedResult<TaskSummaryDto>> ListAsync(
        TaskQueryParams query,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken);

    Task<Result<TaskSummaryDto>> GetByIdAsync(
        Guid id,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken);

    Task<Result<TaskSummaryDto>> CreateAsync(
        CreateTaskRequest request,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken);

    Task<Result<TaskSummaryDto>> UpdateAsync(
        Guid id,
        UpdateTaskRequest request,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken);

    Task<Result<TaskSummaryDto>> TransitionStatusAsync(
        Guid id,
        TransitionTaskStatusRequest request,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken);

    Task<Result<TaskSummaryDto>> VerifyAsync(
        Guid id,
        VerifyTaskRequest request,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken);

    Task<Result> DeleteAsync(
        Guid id,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken);

    Task<IReadOnlyList<WorkListDto>> ListWorkListsAsync(
        Guid? projectId,
        Guid? departmentId,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken);

    Task<Result<WorkListDto>> CreateWorkListAsync(
        CreateWorkListRequest request,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken);

    Task<Result<WorkListDto>> UpdateWorkListAsync(
        Guid id,
        UpdateWorkListRequest request,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken);

    Task<Result> DeleteWorkListAsync(
        Guid id,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken);
}

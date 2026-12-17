using WorkForceHub.Application.Common;

namespace WorkForceHub.Application.Features.Projects;

public interface IProjectService
{
    Task<PagedResult<ProjectSummaryDto>> ListAsync(
        ProjectQueryParams query,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken);

    Task<Result<ProjectDetailDto>> GetByIdAsync(
        Guid id,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken);

    Task<Result<ProjectDetailDto>> CreateAsync(
        CreateProjectRequest request,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken);

    Task<Result<ProjectDetailDto>> UpdateAsync(
        Guid id,
        UpdateProjectRequest request,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken);

    Task<Result<ProjectSummaryDto>> TransitionStatusAsync(
        Guid id,
        TransitionProjectStatusRequest request,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken);

    Task<Result<ProjectMemberDto>> AddMemberAsync(
        Guid projectId,
        AddProjectMemberRequest request,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken);

    Task<Result> RemoveMemberAsync(
        Guid projectId,
        Guid memberId,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken);

    Task<Result<MilestoneDto>> CreateMilestoneAsync(
        Guid projectId,
        CreateMilestoneRequest request,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken);

    Task<Result<MilestoneDto>> UpdateMilestoneAsync(
        Guid projectId,
        Guid milestoneId,
        UpdateMilestoneRequest request,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken);

    Task<Result<MilestoneDto>> ReviewMilestoneByClientAsync(
        Guid projectId,
        Guid milestoneId,
        ClientMilestoneReviewRequest request,
        Guid currentUserId,
        CancellationToken cancellationToken);
}

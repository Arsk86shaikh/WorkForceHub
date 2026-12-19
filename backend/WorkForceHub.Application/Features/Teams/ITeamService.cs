using WorkForceHub.Application.Common;

namespace WorkForceHub.Application.Features.Teams;

public interface ITeamService
{
    Task<IReadOnlyList<TeamDto>> ListAsync(bool includeInactive, CancellationToken cancellationToken);
    Task<Result<TeamDto>> GetByIdAsync(Guid id, CancellationToken cancellationToken);
    Task<Result<TeamDto>> CreateAsync(CreateTeamRequest request, CancellationToken cancellationToken);
    Task<Result<TeamDto>> UpdateAsync(Guid id, UpdateTeamRequest request, CancellationToken cancellationToken);
    Task<Result<TeamMemberAssignmentResultDto>> AddMemberAsync(
        Guid teamId,
        AddTeamMemberRequest request,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken);
    Task<Result<TeamMemberDto>> EndMemberAsync(
        Guid teamId,
        Guid memberId,
        EndTeamMemberRequest request,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken);
    Task<Result> RemoveMemberAsync(
        Guid teamId,
        Guid memberId,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken);
}

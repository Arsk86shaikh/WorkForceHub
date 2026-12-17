using WorkForceHub.Application.Common;

namespace WorkForceHub.Application.Features.Company;

public interface ICompanyService
{
    Task<CompanyProfileDto> GetProfileAsync(CancellationToken cancellationToken);
    Task<Result<CompanyProfileDto>> UpdateProfileAsync(
        UpdateCompanyProfileRequest request,
        CancellationToken cancellationToken);
}

using Microsoft.Extensions.Logging;
using WorkForceHub.Application.Common;
using WorkForceHub.Application.Features.Company;
using WorkForceHub.Domain.Entities;
using WorkForceHub.Infrastructure.Persistence;

namespace WorkForceHub.Infrastructure.Services;

public sealed class CompanyService(
    ApplicationDbContext dbContext,
    ILogger<CompanyService> logger) : ICompanyService
{
    public async Task<CompanyProfileDto> GetProfileAsync(CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        return ToDto(company);
    }

    public async Task<Result<CompanyProfileDto>> UpdateProfileAsync(
        UpdateCompanyProfileRequest request,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);

        try
        {
            company.UpdateProfile(
                request.Name,
                request.RegistrationDetails,
                request.Timezone,
                request.Currency,
                request.PrimaryLocation,
                request.ContactEmail,
                DateTimeOffset.UtcNow);
        }
        catch (ArgumentException ex)
        {
            return Result<CompanyProfileDto>.Validation(ex.Message);
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        logger.LogInformation("Updated company profile {CompanyId}.", company.Id);
        return Result<CompanyProfileDto>.Success(ToDto(company));
    }

    private static CompanyProfileDto ToDto(Company company) => new(
        company.Id,
        company.Name,
        company.RegistrationDetails,
        company.Timezone,
        company.Currency,
        company.PrimaryLocation,
        company.ContactEmail,
        company.UpdatedAtUtc);
}

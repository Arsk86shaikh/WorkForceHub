using Microsoft.EntityFrameworkCore;
using WorkForceHub.Domain.Entities;
using WorkForceHub.Infrastructure.Persistence;

namespace WorkForceHub.Infrastructure.Services;

/// <summary>
/// Resolves or initializes the single company tenant profile shared by Phase 2 workforce modules.
/// </summary>
internal static class CompanyResolver
{
    public static async Task<Company> GetOrCreatePrimaryAsync(
        ApplicationDbContext dbContext,
        CancellationToken cancellationToken)
    {
        var existing = await dbContext.Companies
            .OrderBy(c => c.CreatedAtUtc)
            .FirstOrDefaultAsync(cancellationToken);

        if (existing is not null)
        {
            return existing;
        }

        var company = Company.Create(
            name: "WorkForceHub Operations",
            registrationDetails: "REG-WFH-2026",
            timezone: "Asia/Kolkata",
            currency: "INR",
            primaryLocation: "Central Operations HQ",
            contactEmail: "operations@workforcehub.local",
            utcNow: DateTimeOffset.UtcNow);

        dbContext.Companies.Add(company);
        await dbContext.SaveChangesAsync(cancellationToken);
        return company;
    }
}

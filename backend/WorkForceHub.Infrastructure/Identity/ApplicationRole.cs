using Microsoft.AspNetCore.Identity;

namespace WorkForceHub.Infrastructure.Identity;

/// <summary>
/// ASP.NET Core Identity role persisted in the workforce schema.
/// </summary>
public sealed class ApplicationRole : IdentityRole<Guid>
{
    public ApplicationRole()
    {
    }

    public ApplicationRole(string roleName, string? description = null)
        : base(roleName)
    {
        Description = description;
    }

    public string? Description { get; set; }
}

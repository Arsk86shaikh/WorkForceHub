namespace WorkForceHub.Infrastructure.Identity;

/// <summary>
/// Configuration settings for JWT access tokens and refresh token lifetimes.
/// </summary>
public sealed class JwtOptions
{
    public const string SectionName = "Jwt";

    public string Issuer { get; set; } = "WorkForceHub";
    public string Audience { get; set; } = "WorkForceHub.Client";
    public string SigningKey { get; set; } = string.Empty;
    public int AccessTokenMinutes { get; set; } = 15;
    public int RefreshTokenDays { get; set; } = 7;
}

using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using WorkForceHub.Application.Features.Auth;

namespace WorkForceHub.Infrastructure.Identity;

/// <summary>
/// Generates signed JWT access tokens and cryptographically random SHA-256 hashed refresh tokens.
/// </summary>
public sealed class JwtTokenService(IOptions<JwtOptions> options) : ITokenService
{
    private readonly JwtOptions _options = options.Value;

    public GeneratedAccessToken CreateAccessToken(
        Guid userId,
        string email,
        string fullName,
        IReadOnlyList<string> roles)
    {
        if (string.IsNullOrWhiteSpace(_options.SigningKey) || _options.SigningKey.Length < 32)
        {
            throw new InvalidOperationException("Jwt:SigningKey must be at least 32 characters.");
        }

        var now = DateTimeOffset.UtcNow;
        var expires = now.AddMinutes(_options.AccessTokenMinutes > 0 ? _options.AccessTokenMinutes : 15);

        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, userId.ToString()),
            new(ClaimTypes.NameIdentifier, userId.ToString()),
            new(JwtRegisteredClaimNames.Email, email),
            new(ClaimTypes.Email, email),
            new(ClaimTypes.Name, fullName),
            new(JwtRegisteredClaimNames.Jti, Guid.CreateVersion7().ToString("N"))
        };

        foreach (var role in roles)
        {
            claims.Add(new Claim(ClaimTypes.Role, role));
        }

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_options.SigningKey));
        var credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(
            issuer: _options.Issuer,
            audience: _options.Audience,
            claims: claims,
            notBefore: now.UtcDateTime,
            expires: expires.UtcDateTime,
            signingCredentials: credentials);

        var encoded = new JwtSecurityTokenHandler().WriteToken(token);
        return new GeneratedAccessToken(encoded, expires);
    }

    public GeneratedRefreshToken CreateRefreshToken()
    {
        var randomBytes = RandomNumberGenerator.GetBytes(64);
        var plaintext = Convert.ToBase64String(randomBytes)
            .TrimEnd('=')
            .Replace('+', '-')
            .Replace('/', '_');

        var now = DateTimeOffset.UtcNow;
        var days = _options.RefreshTokenDays > 0 ? _options.RefreshTokenDays : 7;
        return new GeneratedRefreshToken(
            plaintext,
            HashRefreshToken(plaintext),
            now,
            now.AddDays(days));
    }

    public string HashRefreshToken(string plaintextToken)
    {
        var bytes = Encoding.UTF8.GetBytes(plaintextToken);
        var hash = SHA256.HashData(bytes);
        return Convert.ToHexStringLower(hash);
    }
}

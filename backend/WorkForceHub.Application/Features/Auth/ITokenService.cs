namespace WorkForceHub.Application.Features.Auth;

public sealed record GeneratedAccessToken(string Token, DateTimeOffset ExpiresAtUtc);

public sealed record GeneratedRefreshToken(
    string PlaintextToken,
    string TokenHash,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset ExpiresAtUtc);

/// <summary>
/// Issues short-lived JWT access tokens and cryptographically random hashed refresh tokens.
/// </summary>
public interface ITokenService
{
    GeneratedAccessToken CreateAccessToken(
        Guid userId,
        string email,
        string fullName,
        IReadOnlyList<string> roles);

    GeneratedRefreshToken CreateRefreshToken();

    string HashRefreshToken(string plaintextToken);
}

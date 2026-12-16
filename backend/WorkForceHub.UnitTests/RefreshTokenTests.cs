using WorkForceHub.Application.Common;
using WorkForceHub.Domain.Entities;
using WorkForceHub.Domain.Enums;

namespace WorkForceHub.UnitTests;

public sealed class RefreshTokenTests
{
    [Fact]
    public void Create_WithValidArguments_CreatesActiveUuidV7Token()
    {
        var now = DateTimeOffset.UtcNow;
        var token = RefreshToken.Create(
            Guid.CreateVersion7(),
            "hashed_token_value",
            now,
            now.AddDays(7),
            "127.0.0.1");

        Assert.NotEqual(Guid.Empty, token.Id);
        Assert.Equal(7, token.Id.Version);
        Assert.True(token.IsActive(now.AddMinutes(1)));
        Assert.False(token.IsRevoked);
        Assert.False(token.IsExpired(now.AddDays(6)));
        Assert.True(token.IsExpired(now.AddDays(7)));
    }

    [Fact]
    public void Revoke_MarksTokenInactiveAndIsIdempotent()
    {
        var now = DateTimeOffset.UtcNow;
        var token = RefreshToken.Create(
            Guid.CreateVersion7(),
            "hash_1",
            now,
            now.AddDays(7),
            null);

        token.Revoke(now.AddMinutes(5), "Rotated", "hash_2");
        token.Revoke(now.AddMinutes(10), "IgnoredSecondReason", "hash_3");

        Assert.True(token.IsRevoked);
        Assert.False(token.IsActive(now.AddMinutes(6)));
        Assert.Equal("Rotated", token.RevokedReason);
        Assert.Equal("hash_2", token.ReplacedByTokenHash);
    }

    [Fact]
    public void Create_RejectsInvalidArguments()
    {
        var now = DateTimeOffset.UtcNow;

        Assert.Throws<ArgumentException>(() =>
            RefreshToken.Create(Guid.Empty, "hash", now, now.AddDays(1), null));
        Assert.Throws<ArgumentException>(() =>
            RefreshToken.Create(Guid.CreateVersion7(), " ", now, now.AddDays(1), null));
        Assert.Throws<ArgumentException>(() =>
            RefreshToken.Create(Guid.CreateVersion7(), "hash", now, now, null));
    }

    [Theory]
    [InlineData(AppRoles.CompanyAdmin, true)]
    [InlineData(AppRoles.ProjectManager, true)]
    [InlineData(AppRoles.Supervisor, true)]
    [InlineData(AppRoles.Worker, true)]
    [InlineData(AppRoles.Client, true)]
    [InlineData("SuperUser", false)]
    [InlineData("", false)]
    public void AppRoles_IsValid_MatchesExpectedRoles(string role, bool expected)
    {
        Assert.Equal(expected, AppRoles.IsValid(role));
    }

    [Fact]
    public void PagedResult_Normalize_ClampsBounds()
    {
        var (page1, size1) = PagedResult<string>.Normalize(0, 500);
        Assert.Equal(1, page1);
        Assert.Equal(PagedResult<string>.MaxPageSize, size1);

        var (page2, size2) = PagedResult<string>.Normalize(3, 0);
        Assert.Equal(3, page2);
        Assert.Equal(20, size2);
    }
}

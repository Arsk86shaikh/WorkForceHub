using WorkForceHub.Infrastructure.Persistence;

namespace WorkForceHub.UnitTests;

public sealed class DatabaseRuntimeOptionsTests
{
    [Theory]
    [InlineData(null, false)]
    [InlineData("", false)]
    [InlineData("   ", false)]
    [InlineData("Host=aws-1-eu-west-1.pooler.supabase.com;Password=PASTE_YOUR_DB_PASSWORD", false)]
    [InlineData("Host=aws-1-eu-west-1.pooler.supabase.com;Password=REPLACE_WITH_YOUR_PASSWORD", false)]
    [InlineData("postgresql://postgres:[YOUR-DATABASE-PASSWORD]@db.cdeiglnowcggyemejnto.supabase.co:5432/postgres", false)]
    [InlineData("Host=aws-1-eu-west-1.pooler.supabase.com;Port=5432;Database=postgres;Username=postgres.abc;Password=real_pw", true)]
    public void IsPostgresConfigured_DistinguishesRealStringsFromEmptyOrPlaceholders(
        string? connectionString,
        bool expected)
    {
        Assert.Equal(expected, DatabaseRuntimeOptions.IsPostgresConfigured(connectionString));
    }
}

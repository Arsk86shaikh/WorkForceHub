using Npgsql;
using WorkForceHub.Infrastructure.Persistence;

namespace WorkForceHub.UnitTests;

public sealed class PostgresConnectionStringNormalizerTests
{
    [Fact]
    public void Normalize_PreservesStandardKeyValueConnectionString()
    {
        const string input = "Host=aws-1-eu-west-1.pooler.supabase.com;Port=5432;Database=postgres;Username=postgres.abc;Password=secret";

        var result = PostgresConnectionStringNormalizer.Normalize(input);

        Assert.Equal(input, result);
    }

    [Fact]
    public void Normalize_ConvertsSupabasePoolerUri_WithSslAndPortSettings()
    {
        const string uri = "postgresql://postgres.cdeiglnowcggyemejnto:MyP%40ssword1!@aws-1-eu-west-1.pooler.supabase.com:6543/postgres";

        var normalized = PostgresConnectionStringNormalizer.Normalize(uri);
        var builder = new NpgsqlConnectionStringBuilder(normalized);

        Assert.Equal("aws-1-eu-west-1.pooler.supabase.com", builder.Host);
        Assert.Equal(6543, builder.Port);
        Assert.Equal("postgres", builder.Database);
        Assert.Equal("postgres.cdeiglnowcggyemejnto", builder.Username);
        Assert.Equal("MyP@ssword1!", builder.Password);
        Assert.Equal(SslMode.Require, builder.SslMode);
        Assert.Equal(0, builder.MaxAutoPrepare);
    }

    [Fact]
    public void Normalize_RejectsMalformedPostgresUri()
    {
        Assert.Throws<FormatException>(() =>
            PostgresConnectionStringNormalizer.Normalize("postgresql://"));
    }
}

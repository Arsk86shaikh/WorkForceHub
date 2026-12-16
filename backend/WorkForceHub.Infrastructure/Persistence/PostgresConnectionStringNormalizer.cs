using Npgsql;

namespace WorkForceHub.Infrastructure.Persistence;

/// <summary>
/// Normalizes standard Npgsql key-value strings and Supabase PostgreSQL URIs into valid Npgsql connection strings.
/// </summary>
public static class PostgresConnectionStringNormalizer
{
    public static string Normalize(string rawConnectionString)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(rawConnectionString);

        var trimmed = rawConnectionString.Trim();
        if (!trimmed.StartsWith("postgres://", StringComparison.OrdinalIgnoreCase) &&
            !trimmed.StartsWith("postgresql://", StringComparison.OrdinalIgnoreCase))
        {
            return trimmed;
        }

        if (!Uri.TryCreate(trimmed, UriKind.Absolute, out var uri) ||
            string.IsNullOrWhiteSpace(uri.Host))
        {
            throw new FormatException("Invalid PostgreSQL connection URI.");
        }

        var builder = new NpgsqlConnectionStringBuilder
        {
            Host = uri.Host,
            Port = uri.Port > 0 ? uri.Port : 5432,
            Database = string.IsNullOrWhiteSpace(uri.AbsolutePath.Trim('/'))
                ? "postgres"
                : Uri.UnescapeDataString(uri.AbsolutePath.Trim('/'))
        };

        if (!string.IsNullOrEmpty(uri.UserInfo))
        {
            var userInfoParts = uri.UserInfo.Split(':', 2);
            builder.Username = Uri.UnescapeDataString(userInfoParts[0]);
            if (userInfoParts.Length == 2)
            {
                builder.Password = Uri.UnescapeDataString(userInfoParts[1]);
            }
        }

        var explicitSslMode = false;
        if (!string.IsNullOrWhiteSpace(uri.Query))
        {
            foreach (var segment in uri.Query.TrimStart('?').Split('&', StringSplitOptions.RemoveEmptyEntries))
            {
                var kv = segment.Split('=', 2);
                if (kv.Length != 2)
                {
                    continue;
                }

                var key = Uri.UnescapeDataString(kv[0]).Trim();
                var value = Uri.UnescapeDataString(kv[1]).Trim();

                if (string.Equals(key, "sslmode", StringComparison.OrdinalIgnoreCase) &&
                    Enum.TryParse<SslMode>(value, ignoreCase: true, out var sslMode))
                {
                    builder.SslMode = sslMode;
                    explicitSslMode = true;
                }
            }
        }

        if (!explicitSslMode &&
            (uri.Host.EndsWith(".supabase.co", StringComparison.OrdinalIgnoreCase) ||
             uri.Host.EndsWith(".supabase.com", StringComparison.OrdinalIgnoreCase)))
        {
            builder.SslMode = SslMode.Require;
        }

        // Supabase transaction pooler (port 6543) does not support prepared statements cleanly.
        if (builder.Port == 6543)
        {
            builder.MaxAutoPrepare = 0;
        }

        return builder.ConnectionString;
    }
}

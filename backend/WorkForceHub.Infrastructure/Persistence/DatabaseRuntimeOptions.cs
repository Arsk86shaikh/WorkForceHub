using System.Diagnostics.CodeAnalysis;

namespace WorkForceHub.Infrastructure.Persistence;

/// <summary>
/// Tracks whether the application uses the Development local fallback database when PostgreSQL is unconfigured.
/// </summary>
public sealed record DatabaseRuntimeOptions(bool UseLocalFallback)
{
    private static readonly string[] PlaceholderTokens =
    [
        "REPLACE_WITH_YOUR_PASSWORD",
        "PASTE_YOUR_DB_PASSWORD",
        "YOUR_SUPABASE_DB_PASSWORD",
        "[YOUR-DATABASE-PASSWORD]"
    ];

    public static bool IsPostgresConfigured([NotNullWhen(true)] string? connectionString)
    {
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            return false;
        }

        foreach (var token in PlaceholderTokens)
        {
            if (connectionString.Contains(token, StringComparison.OrdinalIgnoreCase))
            {
                return false;
            }
        }

        return true;
    }
}

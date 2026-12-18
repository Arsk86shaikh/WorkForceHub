namespace WorkForceHub.API.Extensions;

/// <summary>
/// Loads key=value pairs from a local gitignored backend/.env file into process environment variables before host startup.
/// </summary>
public static class DotEnvLoader
{
    public static void LoadForSolution()
    {
        foreach (var candidate in GetCandidatePaths())
        {
            if (File.Exists(candidate))
            {
                LoadFile(candidate);
                return;
            }
        }
    }

    private static IEnumerable<string> GetCandidatePaths()
    {
        var cwd = Directory.GetCurrentDirectory();
        yield return Path.Combine(cwd, "backend", ".env");
        yield return Path.Combine(cwd, ".env");
        yield return Path.GetFullPath(Path.Combine(cwd, "..", ".env"));

        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null)
        {
            if (File.Exists(Path.Combine(dir.FullName, "WorkForceHub.sln")))
            {
                yield return Path.Combine(dir.FullName, ".env");
                yield break;
            }

            dir = dir.Parent;
        }
    }

    private static void LoadFile(string path)
    {
        foreach (var rawLine in File.ReadLines(path))
        {
            var line = rawLine.Trim();
            if (string.IsNullOrEmpty(line) || line.StartsWith('#'))
            {
                continue;
            }

            if (line.StartsWith("export ", StringComparison.OrdinalIgnoreCase))
            {
                line = line["export ".Length..].TrimStart();
            }

            var separatorIndex = line.IndexOf('=');
            if (separatorIndex <= 0)
            {
                continue;
            }

            var key = line[..separatorIndex].Trim();
            var value = line[(separatorIndex + 1)..].Trim();

            if (value.Length >= 2 &&
                ((value.StartsWith('"') && value.EndsWith('"')) ||
                 (value.StartsWith('\'') && value.EndsWith('\''))))
            {
                value = value[1..^1];
            }

            if (!string.IsNullOrEmpty(key) &&
                string.IsNullOrEmpty(Environment.GetEnvironmentVariable(key)))
            {
                Environment.SetEnvironmentVariable(key, value);
            }
        }
    }
}

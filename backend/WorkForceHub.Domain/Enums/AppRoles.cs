namespace WorkForceHub.Domain.Enums;

/// <summary>
/// Application authorization roles defined by the WorkForceHub blueprint.
/// </summary>
public static class AppRoles
{
    public const string CompanyAdmin = "CompanyAdmin";
    public const string ProjectManager = "ProjectManager";
    public const string Supervisor = "Supervisor";
    public const string Worker = "Worker";
    public const string Client = "Client";

    public static readonly IReadOnlyList<string> All =
    [
        CompanyAdmin,
        ProjectManager,
        Supervisor,
        Worker,
        Client
    ];

    public static bool IsValid(string? role) =>
        !string.IsNullOrWhiteSpace(role) &&
        All.Contains(role, StringComparer.Ordinal);
}

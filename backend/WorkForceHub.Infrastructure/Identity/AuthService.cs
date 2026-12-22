using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using WorkForceHub.Application.Common;
using WorkForceHub.Application.Features.Auth;
using WorkForceHub.Domain.Entities;
using WorkForceHub.Domain.Enums;
using WorkForceHub.Infrastructure.Persistence;
using WorkForceHub.Infrastructure.Services;

namespace WorkForceHub.Infrastructure.Identity;

/// <summary>
/// Implements strong authentication, hashed refresh token rotation, lockout enforcement, and user management.
/// </summary>
public sealed class AuthService(
    UserManager<ApplicationUser> userManager,
    RoleManager<ApplicationRole> roleManager,
    ApplicationDbContext dbContext,
    ITokenService tokenService,
    ILogger<AuthService> logger) : IAuthService
{
    public async Task<SetupStatusDto> GetSetupStatusAsync(CancellationToken cancellationToken)
    {
        var hasUsers = await dbContext.Users.AsNoTracking().AnyAsync(cancellationToken);
        return new SetupStatusDto(!hasUsers);
    }

    public async Task<Result<AuthSessionDto>> BootstrapAdminAsync(
        BootstrapAdminRequest request,
        string? ipAddress,
        CancellationToken cancellationToken)
    {
        var email = NormalizeEmail(request.Email);
        var fullName = request.FullName.Trim();

        await using var transaction = dbContext.Database.IsRelational()
            ? await dbContext.Database.BeginTransactionAsync(cancellationToken)
            : null;

        if (await dbContext.Users.AnyAsync(cancellationToken))
        {
            return Result<AuthSessionDto>.Conflict(
                "Workspace administrator already exists. Sign in with an existing account.");
        }

        await EnsureRolesSeededAsync(cancellationToken);

        var now = DateTimeOffset.UtcNow;
        var user = new ApplicationUser
        {
            Id = Guid.CreateVersion7(),
            UserName = email,
            Email = email,
            FullName = fullName,
            EmailConfirmed = true,
            IsActive = true,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
            LastLoginAtUtc = now
        };

        var createResult = await userManager.CreateAsync(user, request.Password);
        if (!createResult.Succeeded)
        {
            return Result<AuthSessionDto>.Validation(
                "Administrator account could not be created.",
                ToValidationDictionary(createResult.Errors));
        }

        var roleResult = await userManager.AddToRoleAsync(user, AppRoles.CompanyAdmin);
        if (!roleResult.Succeeded)
        {
            return Result<AuthSessionDto>.Validation(
                "Failed to assign CompanyAdmin role.",
                ToValidationDictionary(roleResult.Errors));
        }

        var session = await IssueSessionAsync(user, [AppRoles.CompanyAdmin], ipAddress, cancellationToken);

        if (transaction is not null)
        {
            await transaction.CommitAsync(cancellationToken);
        }

        logger.LogInformation("Initial CompanyAdmin account bootstrapped for UserId {UserId}.", user.Id);
        return Result<AuthSessionDto>.Success(session);
    }

    public async Task<Result<RegisterResultDto>> RegisterAsync(
        RegisterRequest request,
        CancellationToken cancellationToken)
    {
        if (!AppRoles.IsValid(request.Role))
        {
            return Result<RegisterResultDto>.Validation(
                $"Role must be one of: {string.Join(", ", AppRoles.All)}.",
                new Dictionary<string, string[]>
                {
                    ["role"] = [$"Unsupported role '{request.Role}'."]
                });
        }

        var email = NormalizeEmail(request.Email);
        var fullName = request.FullName.Trim();

        await using var transaction = dbContext.Database.IsRelational()
            ? await dbContext.Database.BeginTransactionAsync(cancellationToken)
            : null;

        var existing = await userManager.FindByEmailAsync(email);
        if (existing is not null)
        {
            return Result<RegisterResultDto>.Conflict("A user with this email address already exists.");
        }

        await EnsureRolesSeededAsync(cancellationToken);

        var now = DateTimeOffset.UtcNow;
        var user = new ApplicationUser
        {
            Id = Guid.CreateVersion7(),
            UserName = email,
            Email = email,
            FullName = fullName,
            EmailConfirmed = true,
            IsActive = true,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        var createResult = await userManager.CreateAsync(user, request.Password);
        if (!createResult.Succeeded)
        {
            return Result<RegisterResultDto>.Validation(
                "Registration failed.",
                ToValidationDictionary(createResult.Errors));
        }

        var roleResult = await userManager.AddToRoleAsync(user, request.Role);
        if (!roleResult.Succeeded)
        {
            return Result<RegisterResultDto>.Validation(
                "Failed to assign selected role.",
                ToValidationDictionary(roleResult.Errors));
        }

        string? configuredCompanyName = null;
        if (string.Equals(request.Role, AppRoles.CompanyAdmin, StringComparison.Ordinal) &&
            !string.IsNullOrWhiteSpace(request.CompanyName))
        {
            var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
            company.UpdateProfile(
                request.CompanyName,
                company.RegistrationDetails,
                company.Timezone,
                company.Currency,
                company.PrimaryLocation,
                company.ContactEmail,
                now);
            await dbContext.SaveChangesAsync(cancellationToken);
            configuredCompanyName = company.Name;
        }

        if (transaction is not null)
        {
            await transaction.CommitAsync(cancellationToken);
        }

        logger.LogInformation("UserId {UserId} registered with role {Role}.", user.Id, request.Role);
        return Result<RegisterResultDto>.Success(new RegisterResultDto(
            ToProfileDto(user, [request.Role]),
            configuredCompanyName,
            "Registration completed. Enter your email, password, and role to sign in."));
    }

    public async Task<Result<AuthSessionDto>> LoginAsync(
        LoginRequest request,
        string? ipAddress,
        CancellationToken cancellationToken)
    {
        var email = NormalizeEmail(request.Email);
        var user = await userManager.FindByEmailAsync(email);
        if (user is null)
        {
            return Result<AuthSessionDto>.Unauthorized("Invalid email or password.");
        }

        if (await userManager.IsLockedOutAsync(user))
        {
            logger.LogWarning("Locked out login attempt blocked for UserId {UserId}.", user.Id);
            return Result<AuthSessionDto>.Unauthorized(
                "Account is temporarily locked due to repeated failed sign-in attempts. Please try again later.");
        }

        var passwordValid = await userManager.CheckPasswordAsync(user, request.Password);
        if (!passwordValid)
        {
            await userManager.AccessFailedAsync(user);
            if (await userManager.IsLockedOutAsync(user))
            {
                logger.LogWarning("UserId {UserId} locked out after failed sign-in attempts.", user.Id);
                return Result<AuthSessionDto>.Unauthorized(
                    "Account is temporarily locked due to repeated failed sign-in attempts. Please try again later.");
            }

            logger.LogWarning("Failed login attempt for UserId {UserId}.", user.Id);
            return Result<AuthSessionDto>.Unauthorized("Invalid email or password.");
        }

        if (!user.IsActive)
        {
            logger.LogWarning("Deactivated user login attempt blocked for UserId {UserId}.", user.Id);
            return Result<AuthSessionDto>.Unauthorized(
                "This account has been deactivated. Contact your company administrator.");
        }

        await userManager.ResetAccessFailedCountAsync(user);

        var roles = (await userManager.GetRolesAsync(user)).ToArray();
        if (!string.IsNullOrWhiteSpace(request.Role))
        {
            if (!AppRoles.IsValid(request.Role))
            {
                return Result<AuthSessionDto>.Validation(
                    $"Role must be one of: {string.Join(", ", AppRoles.All)}.",
                    new Dictionary<string, string[]>
                    {
                        ["role"] = [$"Unsupported role '{request.Role}'."]
                    });
            }

            if (!roles.Contains(request.Role, StringComparer.Ordinal))
            {
                return Result<AuthSessionDto>.Forbidden(
                    $"This account does not hold the '{request.Role}' role. Select your registered role to sign in.");
            }
        }

        var now = DateTimeOffset.UtcNow;
        user.LastLoginAtUtc = now;
        user.UpdatedAtUtc = now;
        await userManager.UpdateAsync(user);

        var session = await IssueSessionAsync(user, roles, ipAddress, cancellationToken);

        logger.LogInformation("UserId {UserId} authenticated successfully.", user.Id);
        return Result<AuthSessionDto>.Success(session);
    }

    public async Task<Result<AuthSessionDto>> RefreshAsync(
        string? refreshToken,
        string? ipAddress,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(refreshToken))
        {
            return Result<AuthSessionDto>.Unauthorized("Refresh token is missing.");
        }

        var tokenHash = tokenService.HashRefreshToken(refreshToken.Trim());
        var storedToken = await dbContext.RefreshTokens
            .SingleOrDefaultAsync(rt => rt.TokenHash == tokenHash, cancellationToken);

        if (storedToken is null)
        {
            return Result<AuthSessionDto>.Unauthorized("Invalid refresh token.");
        }

        var now = DateTimeOffset.UtcNow;

        if (storedToken.IsRevoked)
        {
            logger.LogWarning(
                "Refresh token reuse detected for UserId {UserId}; revoking all active sessions.",
                storedToken.UserId);

            await RevokeAllActiveTokensAsync(
                storedToken.UserId,
                now,
                "Refresh token reuse detected",
                cancellationToken);
            await dbContext.SaveChangesAsync(cancellationToken);

            return Result<AuthSessionDto>.Unauthorized("Refresh token has already been used or revoked.");
        }

        if (storedToken.IsExpired(now))
        {
            storedToken.Revoke(now, "Expired");
            await dbContext.SaveChangesAsync(cancellationToken);
            return Result<AuthSessionDto>.Unauthorized("Refresh token has expired.");
        }

        var user = await userManager.FindByIdAsync(storedToken.UserId.ToString());
        if (user is null || !user.IsActive)
        {
            storedToken.Revoke(now, "User inactive or missing");
            await dbContext.SaveChangesAsync(cancellationToken);
            return Result<AuthSessionDto>.Unauthorized("User account is inactive or unavailable.");
        }

        var roles = (await userManager.GetRolesAsync(user)).ToArray();
        var nextRefresh = tokenService.CreateRefreshToken();
        storedToken.Revoke(now, "Rotated", nextRefresh.TokenHash);

        var replacementEntity = RefreshToken.Create(
            user.Id,
            nextRefresh.TokenHash,
            nextRefresh.CreatedAtUtc,
            nextRefresh.ExpiresAtUtc,
            ipAddress);

        dbContext.RefreshTokens.Add(replacementEntity);
        await dbContext.SaveChangesAsync(cancellationToken);

        var access = tokenService.CreateAccessToken(user.Id, user.Email!, user.FullName, roles);
        return Result<AuthSessionDto>.Success(new AuthSessionDto(
            access.Token,
            access.ExpiresAtUtc,
            nextRefresh.PlaintextToken,
            nextRefresh.ExpiresAtUtc,
            ToProfileDto(user, roles)));
    }

    public async Task LogoutAsync(
        Guid? userId,
        string? refreshToken,
        CancellationToken cancellationToken)
    {
        var now = DateTimeOffset.UtcNow;

        if (!string.IsNullOrWhiteSpace(refreshToken))
        {
            var tokenHash = tokenService.HashRefreshToken(refreshToken.Trim());
            var stored = await dbContext.RefreshTokens
                .SingleOrDefaultAsync(rt => rt.TokenHash == tokenHash, cancellationToken);

            if (stored is not null && !stored.IsRevoked)
            {
                stored.Revoke(now, "User logout");
            }
        }

        if (userId.HasValue)
        {
            await RevokeAllActiveTokensAsync(userId.Value, now, "User logout", cancellationToken);
        }

        await dbContext.SaveChangesAsync(cancellationToken);
    }

    public async Task<Result<UserProfileDto>> GetCurrentUserAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        var user = await dbContext.Users
            .AsNoTracking()
            .SingleOrDefaultAsync(u => u.Id == userId, cancellationToken);

        if (user is null || !user.IsActive)
        {
            return Result<UserProfileDto>.Unauthorized("User session is no longer active.");
        }

        var roles = await GetUserRolesAsync(user.Id, cancellationToken);
        var deptInfo = await ResolveUserDepartmentMapAsync([user.Id], cancellationToken);
        deptInfo.TryGetValue(user.Id, out var dept);
        return Result<UserProfileDto>.Success(ToProfileDto(user, roles, dept?.Id, dept?.Name));
    }

    public async Task<Result<UserProfileDto>> CreateUserAsync(
        CreateUserRequest request,
        CancellationToken cancellationToken)
    {
        if (!AppRoles.IsValid(request.Role))
        {
            return Result<UserProfileDto>.Validation(
                $"Role must be one of: {string.Join(", ", AppRoles.All)}.",
                new Dictionary<string, string[]>
                {
                    ["role"] = [$"Unsupported role '{request.Role}'."]
                });
        }

        if (request.DepartmentId.HasValue && string.Equals(request.Role, AppRoles.Client, StringComparison.Ordinal))
        {
            return Result<UserProfileDto>.Validation("Client accounts cannot be assigned to an internal department.");
        }

        Department? department = null;
        Company? company = null;
        if (request.DepartmentId.HasValue)
        {
            company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
            department = await dbContext.Departments
                .AsNoTracking()
                .SingleOrDefaultAsync(d => d.Id == request.DepartmentId.Value && d.CompanyId == company.Id && d.IsActive, cancellationToken);

            if (department is null)
            {
                return Result<UserProfileDto>.Validation("Selected department does not exist or is inactive.");
            }
        }

        var email = NormalizeEmail(request.Email);
        var existing = await userManager.FindByEmailAsync(email);
        if (existing is not null)
        {
            return Result<UserProfileDto>.Conflict("A user with this email address already exists.");
        }

        await EnsureRolesSeededAsync(cancellationToken);

        var now = DateTimeOffset.UtcNow;
        var user = new ApplicationUser
        {
            Id = Guid.CreateVersion7(),
            UserName = email,
            Email = email,
            FullName = request.FullName.Trim(),
            EmailConfirmed = true,
            IsActive = true,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        var createResult = await userManager.CreateAsync(user, request.Password);
        if (!createResult.Succeeded)
        {
            return Result<UserProfileDto>.Validation(
                "User creation failed.",
                ToValidationDictionary(createResult.Errors));
        }

        var roleResult = await userManager.AddToRoleAsync(user, request.Role);
        if (!roleResult.Succeeded)
        {
            return Result<UserProfileDto>.Validation(
                "Failed to assign user role.",
                ToValidationDictionary(roleResult.Errors));
        }

        // Automatically create and link the internal Employee profile when a Department is chosen.
        if (department is not null && company is not null)
        {
            var code = await GenerateUniqueEmployeeCodeAsync(company.Id, request.Role, cancellationToken);
            var designation = DefaultDesignationForRole(request.Role);
            var employee = Employee.Create(
                company.Id,
                code,
                user.FullName,
                email,
                phone: null,
                department.Id,
                managerEmployeeId: null,
                user.Id,
                designation,
                workLocation: null,
                skills: [],
                AvailabilityStatus.Available,
                now);
            dbContext.Employees.Add(employee);
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        logger.LogInformation("Admin created UserId {UserId} with role {Role} (Dept={DepartmentId}).", user.Id, request.Role, department?.Id);
        return Result<UserProfileDto>.Success(ToProfileDto(user, [request.Role], department?.Id, department?.Name));
    }

    public async Task<PagedResult<UserProfileDto>> ListUsersAsync(
        int page,
        int pageSize,
        CancellationToken cancellationToken)
    {
        var (safePage, safeSize) = PagedResult<UserProfileDto>.Normalize(page, pageSize);

        var totalCount = await dbContext.Users.AsNoTracking().CountAsync(cancellationToken);
        var users = await dbContext.Users
            .AsNoTracking()
            .OrderByDescending(u => u.CreatedAtUtc)
            .Skip((safePage - 1) * safeSize)
            .Take(safeSize)
            .ToListAsync(cancellationToken);

        var userIds = users.Select(u => u.Id).ToArray();
        var roleAssignments = await dbContext.UserRoles
            .AsNoTracking()
            .Where(ur => userIds.Contains(ur.UserId))
            .Join(
                dbContext.Roles.AsNoTracking(),
                ur => ur.RoleId,
                r => r.Id,
                (ur, r) => new { ur.UserId, RoleName = r.Name! })
            .ToListAsync(cancellationToken);

        var rolesByUser = roleAssignments
            .GroupBy(x => x.UserId)
            .ToDictionary(g => g.Key, g => (IReadOnlyList<string>)g.Select(x => x.RoleName).ToArray());

        var deptByUser = await ResolveUserDepartmentMapAsync(userIds, cancellationToken);

        var items = users
            .Select(u =>
            {
                deptByUser.TryGetValue(u.Id, out var dept);
                return ToProfileDto(
                    u,
                    rolesByUser.TryGetValue(u.Id, out var roles) ? roles : [],
                    dept?.Id,
                    dept?.Name);
            })
            .ToList();

        return new PagedResult<UserProfileDto>(items, safePage, safeSize, totalCount);
    }

    public async Task<Result<UserProfileDto>> UpdateUserDepartmentAsync(
        Guid targetUserId,
        UpdateUserDepartmentRequest request,
        CancellationToken cancellationToken)
    {
        var user = await userManager.FindByIdAsync(targetUserId.ToString());
        if (user is null)
        {
            return Result<UserProfileDto>.NotFound("User not found.");
        }

        var roles = (await userManager.GetRolesAsync(user)).ToArray();
        if (roles.Contains(AppRoles.Client, StringComparer.Ordinal))
        {
            return Result<UserProfileDto>.Validation("Client accounts cannot be assigned to an internal department.");
        }

        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        Department? department = null;
        if (request.DepartmentId.HasValue)
        {
            department = await dbContext.Departments
                .AsNoTracking()
                .SingleOrDefaultAsync(d => d.Id == request.DepartmentId.Value && d.CompanyId == company.Id && d.IsActive, cancellationToken);

            if (department is null)
            {
                return Result<UserProfileDto>.Validation("Selected department does not exist or is inactive.");
            }
        }

        var now = DateTimeOffset.UtcNow;
        var employee = await dbContext.Employees
            .FirstOrDefaultAsync(e => e.CompanyId == company.Id && e.UserId == user.Id, cancellationToken);

        if (employee is null)
        {
            var primaryRole = roles.FirstOrDefault() ?? AppRoles.Worker;
            var code = await GenerateUniqueEmployeeCodeAsync(company.Id, primaryRole, cancellationToken);
            employee = Employee.Create(
                company.Id,
                code,
                user.FullName,
                user.Email ?? string.Empty,
                phone: null,
                department?.Id,
                managerEmployeeId: null,
                user.Id,
                DefaultDesignationForRole(primaryRole),
                workLocation: null,
                skills: [],
                AvailabilityStatus.Available,
                now);
            dbContext.Employees.Add(employee);
        }
        else
        {
            employee.UpdateProfile(
                employee.EmployeeCode,
                employee.FullName,
                employee.Email,
                employee.Phone,
                department?.Id,
                employee.ManagerEmployeeId,
                employee.UserId,
                employee.Designation,
                employee.WorkLocation,
                employee.GetSkillList(),
                employee.Availability,
                now);
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        logger.LogInformation("Updated department for UserId {UserId} to {DepartmentId}.", user.Id, department?.Id);
        return Result<UserProfileDto>.Success(ToProfileDto(user, roles, department?.Id, department?.Name));
    }

    public async Task<Result<UserProfileDto>> UpdateUserStatusAsync(
        Guid targetUserId,
        Guid actingAdminUserId,
        UpdateUserStatusRequest request,
        CancellationToken cancellationToken)
    {
        if (targetUserId == actingAdminUserId && !request.IsActive)
        {
            return Result<UserProfileDto>.Validation("Administrators cannot deactivate their own account.");
        }

        var user = await userManager.FindByIdAsync(targetUserId.ToString());
        if (user is null)
        {
            return Result<UserProfileDto>.NotFound("User not found.");
        }

        var now = DateTimeOffset.UtcNow;
        user.IsActive = request.IsActive;
        user.UpdatedAtUtc = now;

        var updateResult = await userManager.UpdateAsync(user);
        if (!updateResult.Succeeded)
        {
            return Result<UserProfileDto>.Validation(
                "Could not update user status.",
                ToValidationDictionary(updateResult.Errors));
        }

        if (!request.IsActive)
        {
            await RevokeAllActiveTokensAsync(user.Id, now, "Account deactivated", cancellationToken);
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        var roles = (await userManager.GetRolesAsync(user)).ToArray();
        var deptByUser = await ResolveUserDepartmentMapAsync([user.Id], cancellationToken);
        deptByUser.TryGetValue(user.Id, out var dept);
        logger.LogInformation(
            "UserId {TargetUserId} active status changed to {IsActive} by Admin {AdminUserId}.",
            targetUserId,
            request.IsActive,
            actingAdminUserId);

        return Result<UserProfileDto>.Success(ToProfileDto(user, roles, dept?.Id, dept?.Name));
    }

    public async Task<Result> ChangePasswordAsync(
        Guid userId,
        ChangePasswordRequest request,
        CancellationToken cancellationToken)
    {
        var user = await userManager.FindByIdAsync(userId.ToString());
        if (user is null || !user.IsActive)
        {
            return Result.Unauthorized("User session is not active.");
        }

        var changeResult = await userManager.ChangePasswordAsync(
            user,
            request.CurrentPassword,
            request.NewPassword);

        if (!changeResult.Succeeded)
        {
            return Result.Validation(
                "Password change failed.",
                ToValidationDictionary(changeResult.Errors));
        }

        var now = DateTimeOffset.UtcNow;
        user.UpdatedAtUtc = now;
        await userManager.UpdateAsync(user);

        await RevokeAllActiveTokensAsync(user.Id, now, "Password changed", cancellationToken);
        await dbContext.SaveChangesAsync(cancellationToken);

        logger.LogInformation("Password updated and active sessions revoked for UserId {UserId}.", user.Id);
        return Result.Success();
    }

    private async Task<AuthSessionDto> IssueSessionAsync(
        ApplicationUser user,
        IReadOnlyList<string> roles,
        string? ipAddress,
        CancellationToken cancellationToken)
    {
        var access = tokenService.CreateAccessToken(user.Id, user.Email!, user.FullName, roles);
        var refresh = tokenService.CreateRefreshToken();

        var entity = RefreshToken.Create(
            user.Id,
            refresh.TokenHash,
            refresh.CreatedAtUtc,
            refresh.ExpiresAtUtc,
            ipAddress);

        dbContext.RefreshTokens.Add(entity);
        await dbContext.SaveChangesAsync(cancellationToken);

        return new AuthSessionDto(
            access.Token,
            access.ExpiresAtUtc,
            refresh.PlaintextToken,
            refresh.ExpiresAtUtc,
            ToProfileDto(user, roles));
    }

    private async Task EnsureRolesSeededAsync(CancellationToken cancellationToken)
    {
        foreach (var roleName in AppRoles.All)
        {
            cancellationToken.ThrowIfCancellationRequested();
            if (!await roleManager.RoleExistsAsync(roleName))
            {
                await roleManager.CreateAsync(new ApplicationRole(roleName, $"{roleName} role"));
            }
        }
    }

    private async Task RevokeAllActiveTokensAsync(
        Guid userId,
        DateTimeOffset nowUtc,
        string reason,
        CancellationToken cancellationToken)
    {
        var activeTokens = await dbContext.RefreshTokens
            .Where(rt => rt.UserId == userId && rt.RevokedAtUtc == null)
            .ToListAsync(cancellationToken);

        foreach (var token in activeTokens)
        {
            token.Revoke(nowUtc, reason);
        }
    }

    private async Task<IReadOnlyList<string>> GetUserRolesAsync(Guid userId, CancellationToken cancellationToken)
    {
        return await dbContext.UserRoles
            .AsNoTracking()
            .Where(ur => ur.UserId == userId)
            .Join(
                dbContext.Roles.AsNoTracking(),
                ur => ur.RoleId,
                r => r.Id,
                (_, r) => r.Name!)
            .ToArrayAsync(cancellationToken);
    }

    private sealed record DepartmentPair(Guid Id, string Name);

    private async Task<Dictionary<Guid, DepartmentPair>> ResolveUserDepartmentMapAsync(
        IReadOnlyCollection<Guid> userIds,
        CancellationToken cancellationToken)
    {
        if (userIds.Count == 0)
        {
            return new Dictionary<Guid, DepartmentPair>();
        }

        var rows = await (from e in dbContext.Employees.AsNoTracking()
                          join d in dbContext.Departments.AsNoTracking() on e.DepartmentId equals d.Id
                          where e.UserId.HasValue && userIds.Contains(e.UserId.Value)
                          select new { UserId = e.UserId!.Value, d.Id, d.Name })
            .ToListAsync(cancellationToken);

        return rows
            .GroupBy(x => x.UserId)
            .ToDictionary(g => g.Key, g => new DepartmentPair(g.First().Id, g.First().Name));
    }

    private async Task<string> GenerateUniqueEmployeeCodeAsync(
        Guid companyId,
        string role,
        CancellationToken cancellationToken)
    {
        var prefix = role switch
        {
            AppRoles.CompanyAdmin => "ADM",
            AppRoles.ProjectManager => "PM",
            AppRoles.Supervisor => "SUP",
            _ => "EMP"
        };

        var existingCodes = await dbContext.Employees
            .AsNoTracking()
            .Where(e => e.CompanyId == companyId && e.EmployeeCode.StartsWith(prefix))
            .Select(e => e.EmployeeCode)
            .ToArrayAsync(cancellationToken);

        var set = existingCodes.ToHashSet(StringComparer.OrdinalIgnoreCase);
        for (var n = 1; n <= 9999; n++)
        {
            var candidate = $"{prefix}-{n:D3}";
            if (!set.Contains(candidate))
            {
                return candidate;
            }
        }

        return $"{prefix}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}";
    }

    private static string DefaultDesignationForRole(string role) => role switch
    {
        AppRoles.CompanyAdmin => "Company Administrator",
        AppRoles.ProjectManager => "Project Manager",
        AppRoles.Supervisor => "Site Supervisor",
        _ => "Field Employee"
    };

    private static string NormalizeEmail(string email) => email.Trim().ToLowerInvariant();

    private static UserProfileDto ToProfileDto(
        ApplicationUser user,
        IReadOnlyList<string> roles,
        Guid? departmentId = null,
        string? departmentName = null) =>
        new(
            user.Id,
            user.FullName,
            user.Email ?? string.Empty,
            roles,
            user.IsActive,
            user.CreatedAtUtc,
            user.LastLoginAtUtc,
            departmentId,
            departmentName);

    private static IReadOnlyDictionary<string, string[]> ToValidationDictionary(
        IEnumerable<IdentityError> errors)
    {
        return errors
            .GroupBy(e => e.Code, StringComparer.OrdinalIgnoreCase)
            .ToDictionary(
                g => g.Key,
                g => g.Select(e => e.Description).ToArray(),
                StringComparer.OrdinalIgnoreCase);
    }
}

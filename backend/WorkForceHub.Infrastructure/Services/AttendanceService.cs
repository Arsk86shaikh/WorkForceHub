using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using WorkForceHub.Application.Common;
using WorkForceHub.Application.Features.Attendance;
using WorkForceHub.Domain.Entities;
using WorkForceHub.Domain.Enums;
using WorkForceHub.Infrastructure.Persistence;

namespace WorkForceHub.Infrastructure.Services;

public sealed class AttendanceService(
    ApplicationDbContext dbContext,
    ILogger<AttendanceService> logger) : IAttendanceService
{
    public async Task<AttendanceRecordDto?> GetCurrentSessionAsync(
        Guid currentUserId,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var openSession = await dbContext.Attendance
            .AsNoTracking()
            .Where(a => a.CompanyId == company.Id && a.UserId == currentUserId && a.CheckOutAtUtc == null)
            .OrderByDescending(a => a.CheckInAtUtc)
            .FirstOrDefaultAsync(cancellationToken);

        if (openSession is null)
        {
            return null;
        }

        var dtos = await MapRecordsAsync([openSession], cancellationToken);
        return dtos[0];
    }

    public async Task<AttendanceSummaryDto> GetSummaryAsync(
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var utcNow = DateTimeOffset.UtcNow;
        var today = ResolveCompanyDate(utcNow, company.Timezone);
        var monthStart = new DateOnly(today.Year, today.Month, 1);

        var visibleUserIds = await ResolveVisibleUserIdsAsync(company.Id, currentUserId, roles, cancellationToken);

        var todayRows = await dbContext.Attendance
            .AsNoTracking()
            .Where(a => a.CompanyId == company.Id && a.WorkDate == today)
            .Where(a => visibleUserIds == null || visibleUserIds.Contains(a.UserId))
            .ToArrayAsync(cancellationToken);

        var presentToday = todayRows.Select(a => a.UserId).Distinct().Count();
        var onBreakToday = todayRows.Count(a => a.Status == AttendanceStatus.OnBreak);
        var completedToday = todayRows.Count(a => a.CheckOutAtUtc != null);

        var myMonthRows = await dbContext.Attendance
            .AsNoTracking()
            .Where(a => a.CompanyId == company.Id && a.UserId == currentUserId && a.WorkDate >= monthStart)
            .ToArrayAsync(cancellationToken);

        var myMonthlyDays = myMonthRows.Select(a => a.WorkDate).Distinct().Count();
        var myMonthlyNetMinutes = myMonthRows.Sum(a => a.CalculateLiveMinutes(utcNow).LiveNetMinutes);
        var myMonthlyOvertimeMinutes = myMonthRows.Sum(a => a.CalculateEffectiveOvertimeMinutes(utcNow));

        return new AttendanceSummaryDto(
            today,
            AttendanceRecord.DefaultScheduledWorkMinutes,
            AttendanceRecord.DefaultLunchBreakAllowanceMinutes,
            AttendanceRecord.MaxOvertimeMinutes,
            presentToday,
            onBreakToday,
            completedToday,
            myMonthlyDays,
            myMonthlyNetMinutes,
            myMonthlyOvertimeMinutes);
    }

    public async Task<PagedResult<AttendanceRecordDto>> ListAsync(
        AttendanceQueryParams query,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var (safePage, safeSize) = PagedResult<AttendanceRecordDto>.Normalize(query.Page, query.PageSize);

        var baseQuery = dbContext.Attendance
            .AsNoTracking()
            .Where(a => a.CompanyId == company.Id);

        if (query.MineOnly)
        {
            baseQuery = baseQuery.Where(a => a.UserId == currentUserId);
        }
        else
        {
            var visibleUserIds = await ResolveVisibleUserIdsAsync(company.Id, currentUserId, roles, cancellationToken);
            if (visibleUserIds is not null)
            {
                baseQuery = baseQuery.Where(a => visibleUserIds.Contains(a.UserId));
            }
        }

        if (query.FromDate.HasValue)
        {
            baseQuery = baseQuery.Where(a => a.WorkDate >= query.FromDate.Value);
        }

        if (query.ToDate.HasValue)
        {
            baseQuery = baseQuery.Where(a => a.WorkDate <= query.ToDate.Value);
        }

        if (query.Status.HasValue)
        {
            baseQuery = baseQuery.Where(a => a.Status == query.Status.Value);
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLowerInvariant();
            var matchingUserIds = await dbContext.Users
                .AsNoTracking()
                .Where(u =>
                    u.FullName.ToLower().Contains(term) ||
                    (u.Email != null && u.Email.ToLower().Contains(term)))
                .Select(u => u.Id)
                .ToArrayAsync(cancellationToken);

            var matchingEmpUserIds = await dbContext.Employees
                .AsNoTracking()
                .Where(e =>
                    e.CompanyId == company.Id &&
                    e.UserId.HasValue &&
                    (e.FullName.ToLower().Contains(term) || e.EmployeeCode.ToLower().Contains(term)))
                .Select(e => e.UserId!.Value)
                .ToArrayAsync(cancellationToken);

            var allMatchedUsers = matchingUserIds.Concat(matchingEmpUserIds).Distinct().ToArray();

            baseQuery = baseQuery.Where(a =>
                allMatchedUsers.Contains(a.UserId) ||
                (a.SiteLocation != null && a.SiteLocation.ToLower().Contains(term)));
        }

        var totalCount = await baseQuery.CountAsync(cancellationToken);
        var rows = await baseQuery
            .OrderByDescending(a => a.CheckInAtUtc)
            .Skip((safePage - 1) * safeSize)
            .Take(safeSize)
            .ToArrayAsync(cancellationToken);

        var dtos = await MapRecordsAsync(rows, cancellationToken);
        return new PagedResult<AttendanceRecordDto>(dtos, safePage, safeSize, totalCount);
    }

    public async Task<Result<AttendanceRecordDto>> CheckInAsync(
        CheckInRequest request,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);

        var hasOpenSession = await dbContext.Attendance
            .AnyAsync(a => a.CompanyId == company.Id && a.UserId == currentUserId && a.CheckOutAtUtc == null, cancellationToken);

        if (hasOpenSession)
        {
            return Result<AttendanceRecordDto>.Conflict(
                "You already have an active check-in session. Please check out before checking in again.");
        }

        var employee = await dbContext.Employees
            .AsNoTracking()
            .FirstOrDefaultAsync(
                e => e.CompanyId == company.Id && e.UserId == currentUserId && e.EmploymentStatus == EmploymentStatus.Active,
                cancellationToken);

        var utcNow = DateTimeOffset.UtcNow;
        var workDate = ResolveCompanyDate(utcNow, company.Timezone);
        var primaryRole = roles.FirstOrDefault() ?? AppRoles.Worker;

        var record = AttendanceRecord.CheckIn(
            company.Id,
            currentUserId,
            employee?.Id,
            primaryRole,
            workDate,
            request.SiteLocation ?? employee?.WorkLocation,
            request.Notes,
            utcNow,
            request.ScheduledWorkMinutes ?? AttendanceRecord.DefaultScheduledWorkMinutes,
            request.LunchBreakAllowanceMinutes ?? AttendanceRecord.DefaultLunchBreakAllowanceMinutes,
            request.ShiftName);

        dbContext.Attendance.Add(record);

        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException)
        {
            return Result<AttendanceRecordDto>.Conflict(
                "An active attendance session already exists for your account.");
        }

        logger.LogInformation("User {UserId} checked in for shift {AttendanceId} on {WorkDate}", currentUserId, record.Id, workDate);
        var dtos = await MapRecordsAsync([record], cancellationToken);
        return Result<AttendanceRecordDto>.Success(dtos[0]);
    }

    public async Task<Result<AttendanceRecordDto>> StartLunchBreakAsync(
        Guid currentUserId,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var record = await dbContext.Attendance
            .Where(a => a.CompanyId == company.Id && a.UserId == currentUserId && a.CheckOutAtUtc == null)
            .OrderByDescending(a => a.CheckInAtUtc)
            .FirstOrDefaultAsync(cancellationToken);

        if (record is null)
        {
            return Result<AttendanceRecordDto>.Validation("Check in first before starting a lunch break.");
        }

        if (!record.TryStartLunchBreak(DateTimeOffset.UtcNow, out var error))
        {
            return Result<AttendanceRecordDto>.Conflict(error);
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        var dtos = await MapRecordsAsync([record], cancellationToken);
        return Result<AttendanceRecordDto>.Success(dtos[0]);
    }

    public async Task<Result<AttendanceRecordDto>> EndLunchBreakAsync(
        Guid currentUserId,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var record = await dbContext.Attendance
            .Where(a => a.CompanyId == company.Id && a.UserId == currentUserId && a.CheckOutAtUtc == null)
            .OrderByDescending(a => a.CheckInAtUtc)
            .FirstOrDefaultAsync(cancellationToken);

        if (record is null)
        {
            return Result<AttendanceRecordDto>.Validation("No active shift session found.");
        }

        if (!record.TryEndLunchBreak(DateTimeOffset.UtcNow, out var error))
        {
            return Result<AttendanceRecordDto>.Conflict(error);
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        var dtos = await MapRecordsAsync([record], cancellationToken);
        return Result<AttendanceRecordDto>.Success(dtos[0]);
    }

    public async Task<Result<AttendanceRecordDto>> CheckOutAsync(
        CheckOutRequest request,
        Guid currentUserId,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var record = await dbContext.Attendance
            .Where(a => a.CompanyId == company.Id && a.UserId == currentUserId && a.CheckOutAtUtc == null)
            .OrderByDescending(a => a.CheckInAtUtc)
            .FirstOrDefaultAsync(cancellationToken);

        if (record is null)
        {
            return Result<AttendanceRecordDto>.Validation("No active check-in session to check out from.");
        }

        if (!record.TryCheckOut(DateTimeOffset.UtcNow, request.Notes, out var error))
        {
            return Result<AttendanceRecordDto>.Conflict(error);
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        logger.LogInformation(
            "User {UserId} checked out of shift {AttendanceId} (Net={Net}m, Break={Break}m, OT={OT}m)",
            currentUserId, record.Id, record.NetWorkMinutes, record.TotalBreakMinutes, record.OvertimeMinutes);

        var dtos = await MapRecordsAsync([record], cancellationToken);
        return Result<AttendanceRecordDto>.Success(dtos[0]);
    }

    public async Task<Result<AttendanceRecordDto>> UpdateOvertimeAsync(
        Guid id,
        UpdateOvertimeRequest request,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken)
    {
        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var record = await dbContext.Attendance
            .SingleOrDefaultAsync(a => a.Id == id && a.CompanyId == company.Id, cancellationToken);

        if (record is null)
        {
            return Result<AttendanceRecordDto>.NotFound("Attendance record not found.");
        }

        if (record.UserId != currentUserId)
        {
            var visibleUserIds = await ResolveVisibleUserIdsAsync(company.Id, currentUserId, roles, cancellationToken);
            if (visibleUserIds is not null && !visibleUserIds.Contains(record.UserId))
            {
                return Result<AttendanceRecordDto>.Forbidden("You do not have permission to update overtime for this record.");
            }
        }

        if (!record.TrySetExtraHours(request.ExtraHoursMinutes, request.Reason, DateTimeOffset.UtcNow, out var error))
        {
            return Result<AttendanceRecordDto>.Validation(error);
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        logger.LogInformation(
            "User {ActorId} updated overtime on attendance {AttendanceId} to extra={Extra}m totalOT={Total}m",
            currentUserId, id, record.ExtraHoursMinutes, record.OvertimeMinutes);

        var dtos = await MapRecordsAsync([record], cancellationToken);
        return Result<AttendanceRecordDto>.Success(dtos[0]);
    }

    public async Task<Result> DeleteAsync(
        Guid id,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken)
    {
        if (!roles.Contains(AppRoles.CompanyAdmin, StringComparer.Ordinal))
        {
            return Result.Forbidden("Only Company Admins can delete attendance records.");
        }

        var company = await CompanyResolver.GetOrCreatePrimaryAsync(dbContext, cancellationToken);
        var record = await dbContext.Attendance
            .SingleOrDefaultAsync(a => a.Id == id && a.CompanyId == company.Id, cancellationToken);

        if (record is null)
        {
            return Result.NotFound("Attendance record not found.");
        }

        dbContext.Attendance.Remove(record);
        await dbContext.SaveChangesAsync(cancellationToken);
        logger.LogInformation("Admin {AdminId} deleted attendance record {AttendanceId}", currentUserId, id);
        return Result.Success();
    }

    /// <summary>
    /// Returns null for CompanyAdmin (all users), or the exact list of visible user IDs for PM/Supervisor/Worker.
    /// </summary>
    private async Task<HashSet<Guid>?> ResolveVisibleUserIdsAsync(
        Guid companyId,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken cancellationToken)
    {
        if (roles.Contains(AppRoles.CompanyAdmin, StringComparer.Ordinal))
        {
            return null;
        }

        var visibleUserIds = new HashSet<Guid> { currentUserId };
        var isManager = roles.Contains(AppRoles.ProjectManager, StringComparer.Ordinal);
        var isSupervisor = roles.Contains(AppRoles.Supervisor, StringComparer.Ordinal);

        if (!isManager && !isSupervisor)
        {
            return visibleUserIds;
        }

        var employees = await dbContext.Employees
            .AsNoTracking()
            .Where(e => e.CompanyId == companyId && e.EmploymentStatus == EmploymentStatus.Active)
            .Select(e => new { e.Id, e.UserId, e.ManagerEmployeeId })
            .ToArrayAsync(cancellationToken);

        var myEmployee = employees.FirstOrDefault(e => e.UserId == currentUserId);
        if (myEmployee is null)
        {
            return visibleUserIds;
        }

        var visibleEmpIds = new HashSet<Guid> { myEmployee.Id };

        if (isManager)
        {
            // Traverse direct and indirect reports under this Project Manager (PM -> Supervisors -> Employees).
            var queue = new Queue<Guid>();
            queue.Enqueue(myEmployee.Id);
            while (queue.Count > 0)
            {
                var mgrId = queue.Dequeue();
                foreach (var sub in employees.Where(e => e.ManagerEmployeeId == mgrId))
                {
                    if (visibleEmpIds.Add(sub.Id))
                    {
                        queue.Enqueue(sub.Id);
                    }
                }
            }

            // Include active members of any project managed by this PM.
            var managedProjectIds = await dbContext.Projects
                .AsNoTracking()
                .Where(p => p.CompanyId == companyId && p.ManagerEmployeeId == myEmployee.Id)
                .Select(p => p.Id)
                .ToArrayAsync(cancellationToken);

            if (managedProjectIds.Length > 0)
            {
                var projectMemberIds = await dbContext.ProjectMembers
                    .AsNoTracking()
                    .Where(pm => managedProjectIds.Contains(pm.ProjectId) && pm.LeftAtUtc == null)
                    .Select(pm => pm.EmployeeId)
                    .ToArrayAsync(cancellationToken);

                foreach (var empId in projectMemberIds)
                {
                    visibleEmpIds.Add(empId);
                }
            }
        }
        else if (isSupervisor)
        {
            foreach (var sub in employees.Where(e => e.ManagerEmployeeId == myEmployee.Id))
            {
                visibleEmpIds.Add(sub.Id);
            }
        }

        // Include active members of teams led by this PM or Supervisor.
        var ledTeamIds = await dbContext.Teams
            .AsNoTracking()
            .Where(t => t.CompanyId == companyId && t.TeamLeadEmployeeId == myEmployee.Id && t.IsActive)
            .Select(t => t.Id)
            .ToArrayAsync(cancellationToken);

        if (ledTeamIds.Length > 0)
        {
            var today = DateOnly.FromDateTime(DateTime.UtcNow);
            var teamMemberEmpIds = await dbContext.TeamMembers
                .AsNoTracking()
                .Where(tm => ledTeamIds.Contains(tm.TeamId) && (tm.EndDate == null || tm.EndDate >= today))
                .Select(tm => tm.EmployeeId)
                .ToArrayAsync(cancellationToken);

            foreach (var empId in teamMemberEmpIds)
            {
                visibleEmpIds.Add(empId);
            }
        }

        foreach (var emp in employees.Where(e => visibleEmpIds.Contains(e.Id) && e.UserId.HasValue))
        {
            visibleUserIds.Add(emp.UserId!.Value);
        }

        return visibleUserIds;
    }

    private async Task<IReadOnlyList<AttendanceRecordDto>> MapRecordsAsync(
        IReadOnlyList<AttendanceRecord> rows,
        CancellationToken cancellationToken)
    {
        if (rows.Count == 0)
        {
            return [];
        }

        var utcNow = DateTimeOffset.UtcNow;
        var userIds = rows.Select(r => r.UserId).Distinct().ToArray();

        var users = await dbContext.Users
            .AsNoTracking()
            .Where(u => userIds.Contains(u.Id))
            .Select(u => new { u.Id, u.FullName })
            .ToDictionaryAsync(u => u.Id, u => u.FullName, cancellationToken);

        var empRows = await dbContext.Employees
            .AsNoTracking()
            .Where(e => e.UserId.HasValue && userIds.Contains(e.UserId.Value))
            .Select(e => new { e.Id, UserId = e.UserId!.Value, e.FullName, e.EmployeeCode, e.DepartmentId })
            .ToArrayAsync(cancellationToken);

        var empByUser = empRows
            .GroupBy(e => e.UserId)
            .ToDictionary(g => g.Key, g => g.First());

        var deptIds = empRows
            .Where(e => e.DepartmentId.HasValue)
            .Select(e => e.DepartmentId!.Value)
            .Distinct()
            .ToArray();

        var deptNames = deptIds.Length == 0
            ? new Dictionary<Guid, string>()
            : await dbContext.Departments
                .AsNoTracking()
                .Where(d => deptIds.Contains(d.Id))
                .Select(d => new { d.Id, d.Name })
                .ToDictionaryAsync(d => d.Id, d => d.Name, cancellationToken);

        return rows.Select(r =>
        {
            empByUser.TryGetValue(r.UserId, out var emp);
            var empName = emp?.FullName ?? (users.TryGetValue(r.UserId, out var fullName) ? fullName : "Team Member");
            var deptName = emp?.DepartmentId.HasValue == true && deptNames.TryGetValue(emp.DepartmentId.Value, out var dn)
                ? dn
                : null;

            var (liveGross, liveBreak, liveNet) = r.CalculateLiveMinutes(utcNow);
            var effectiveOvertime = r.CalculateEffectiveOvertimeMinutes(utcNow);
            var isBreakExceeded = liveBreak > r.LunchBreakAllowanceMinutes;

            return new AttendanceRecordDto(
                r.Id,
                r.CompanyId,
                r.UserId,
                r.EmployeeId ?? emp?.Id,
                empName,
                emp?.EmployeeCode,
                r.UserRole,
                r.ShiftName,
                deptName,
                r.WorkDate,
                r.SiteLocation,
                r.CheckInAtUtc,
                r.LunchBreakStartAtUtc,
                r.LunchBreakEndAtUtc,
                r.CheckOutAtUtc,
                r.ScheduledWorkMinutes,
                r.LunchBreakAllowanceMinutes,
                liveBreak,
                liveGross,
                liveNet,
                r.ExtraHoursMinutes,
                effectiveOvertime,
                r.OvertimeReason,
                isBreakExceeded,
                r.Status,
                r.Notes,
                r.CreatedAtUtc,
                r.UpdatedAtUtc);
        }).ToArray();
    }

    private static DateOnly ResolveCompanyDate(DateTimeOffset utcNow, string? timezoneId)
    {
        if (!string.IsNullOrWhiteSpace(timezoneId))
        {
            try
            {
                var tz = TimeZoneInfo.FindSystemTimeZoneById(timezoneId);
                return DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(utcNow, tz).DateTime);
            }
            catch (TimeZoneNotFoundException)
            {
            }
            catch (InvalidTimeZoneException)
            {
            }
        }

        return DateOnly.FromDateTime(utcNow.UtcDateTime);
    }
}

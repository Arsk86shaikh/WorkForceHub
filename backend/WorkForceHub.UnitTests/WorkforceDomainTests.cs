using WorkForceHub.Domain.Entities;
using WorkForceHub.Domain.Enums;

namespace WorkForceHub.UnitTests;

public sealed class WorkforceDomainTests
{
    [Fact]
    public void Company_UpdateProfile_NormalizesAndValidatesFields()
    {
        var now = DateTimeOffset.UtcNow;
        var company = Company.Create(
            "  Apex Civil Ltd  ",
            " REG-99 ",
            "Asia/Kolkata",
            "inr",
            " Mumbai ",
            "OPS@APEX.COM",
            now);

        Assert.Equal("Apex Civil Ltd", company.Name);
        Assert.Equal("REG-99", company.RegistrationDetails);
        Assert.Equal("INR", company.Currency);
        Assert.Equal("ops@apex.com", company.ContactEmail);

        Assert.Throws<ArgumentException>(() =>
            company.UpdateProfile(" ", null, "UTC", "USD", null, null, now));
    }

    [Fact]
    public void Employee_DeactivateAndActivate_PreservesRecordAndTogglesAvailability()
    {
        var companyId = Guid.CreateVersion7();
        var now = DateTimeOffset.UtcNow;

        var employee = Employee.Create(
            companyId,
            "emp-010",
            "Asha Nair",
            "ASHA@COMPANY.COM",
            null,
            null,
            null,
            null,
            "Structural Engineer",
            "Site North",
            ["Structural QA", "structural qa", "CAD"],
            AvailabilityStatus.OnSite,
            now);

        Assert.Equal("EMP-010", employee.EmployeeCode);
        Assert.Equal("asha@company.com", employee.Email);
        Assert.Equal(["Structural QA", "CAD"], employee.GetSkillList());

        Assert.Throws<ArgumentException>(() =>
            employee.UpdateProfile(
                "EMP-010",
                "Asha Nair",
                "asha@company.com",
                null,
                null,
                employee.Id,
                null,
                "Structural Engineer",
                null,
                null,
                AvailabilityStatus.Available,
                now));

        employee.Deactivate(now.AddHours(1));
        Assert.Equal(EmploymentStatus.Inactive, employee.EmploymentStatus);
        Assert.Equal(AvailabilityStatus.Unavailable, employee.Availability);
        Assert.NotNull(employee.DeactivatedAtUtc);

        employee.Activate(AvailabilityStatus.Available, now.AddHours(2));
        Assert.Equal(EmploymentStatus.Active, employee.EmploymentStatus);
        Assert.Equal(AvailabilityStatus.Available, employee.Availability);
        Assert.Null(employee.DeactivatedAtUtc);
    }

    [Fact]
    public void TeamMember_OverlapsAndEndMembership_EnforceDateInvariants()
    {
        var now = DateTimeOffset.UtcNow;
        var teamId = Guid.CreateVersion7();
        var employeeId = Guid.CreateVersion7();

        Assert.Throws<ArgumentException>(() =>
            TeamMember.Create(
                teamId,
                employeeId,
                "Lead",
                new DateOnly(2026, 5, 10),
                new DateOnly(2026, 5, 9),
                now));

        var member = TeamMember.Create(
            teamId,
            employeeId,
            "Rigger",
            new DateOnly(2026, 5, 1),
            new DateOnly(2026, 5, 15),
            now);

        Assert.True(member.Overlaps(new DateOnly(2026, 5, 15), null));
        Assert.False(member.Overlaps(new DateOnly(2026, 5, 16), new DateOnly(2026, 5, 30)));
        Assert.True(member.IsActiveOn(new DateOnly(2026, 5, 10)));
        Assert.False(member.IsActiveOn(new DateOnly(2026, 5, 16)));

        Assert.Throws<ArgumentException>(() =>
            member.EndMembership(new DateOnly(2026, 4, 30), now));
    }
}

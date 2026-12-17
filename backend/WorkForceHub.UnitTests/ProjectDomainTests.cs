using WorkForceHub.Domain.Entities;
using WorkForceHub.Domain.Enums;

namespace WorkForceHub.UnitTests;

public sealed class ProjectDomainTests
{
    [Fact]
    public void Project_TransitionStatus_EnforcesAllowedLifecycleMatrix()
    {
        var now = DateTimeOffset.UtcNow;
        var project = Project.Create(
            Guid.CreateVersion7(),
            "wfh-301",
            "Metro Grid Expansion",
            "Substation bay work",
            "North Sector",
            null,
            null,
            new DateOnly(2026, 7, 1),
            new DateOnly(2026, 12, 31),
            PriorityLevel.High,
            125000.456m,
            now);

        Assert.Equal("WFH-301", project.ProjectCode);
        Assert.Equal(125000.46m, project.Budget);
        Assert.Equal(ProjectStatus.Planning, project.Status);

        // Planning cannot jump directly to Completed
        Assert.Throws<InvalidOperationException>(() =>
            project.TransitionStatus(ProjectStatus.Completed, now.AddMinutes(5)));

        project.TransitionStatus(ProjectStatus.Active, now.AddMinutes(10));
        Assert.Equal(ProjectStatus.Active, project.Status);

        // Active cannot jump directly to Archived
        Assert.Throws<InvalidOperationException>(() =>
            project.TransitionStatus(ProjectStatus.Archived, now.AddMinutes(15)));

        project.TransitionStatus(ProjectStatus.Completed, now.AddMinutes(20));
        project.TransitionStatus(ProjectStatus.Archived, now.AddMinutes(30));
        Assert.Equal(ProjectStatus.Archived, project.Status);

        // Archived is terminal
        Assert.Throws<InvalidOperationException>(() =>
            project.TransitionStatus(ProjectStatus.Active, now.AddMinutes(40)));
    }

    [Fact]
    public void Project_Create_RejectsInvalidDatesAndNegativeBudget()
    {
        var now = DateTimeOffset.UtcNow;
        var companyId = Guid.CreateVersion7();

        Assert.Throws<ArgumentException>(() =>
            Project.Create(
                companyId,
                "WFH-ERR",
                "Bad Dates",
                null,
                null,
                null,
                null,
                new DateOnly(2026, 10, 10),
                new DateOnly(2026, 10, 1),
                PriorityLevel.Low,
                1000m,
                now));

        Assert.Throws<ArgumentOutOfRangeException>(() =>
            Project.Create(
                companyId,
                "WFH-NEG",
                "Bad Budget",
                null,
                null,
                null,
                null,
                null,
                null,
                PriorityLevel.Low,
                -1m,
                now));
    }

    [Fact]
    public void Milestone_UpdateAndClientReview_TrackCompletionAndFeedback()
    {
        var now = DateTimeOffset.UtcNow;
        var milestone = Milestone.Create(
            Guid.CreateVersion7(),
            "Foundation Concrete Pour",
            "North bay footing",
            new DateOnly(2026, 8, 15),
            now);

        Assert.Equal(MilestoneStatus.Pending, milestone.Status);
        Assert.Null(milestone.CompletedAtUtc);

        milestone.Update(
            "Foundation Concrete Pour",
            "North bay footing",
            new DateOnly(2026, 8, 15),
            MilestoneStatus.Completed,
            now.AddDays(1));
        Assert.NotNull(milestone.CompletedAtUtc);

        milestone.Update(
            "Foundation Concrete Pour",
            "Reopened for inspection",
            new DateOnly(2026, 8, 16),
            MilestoneStatus.InProgress,
            now.AddDays(2));
        Assert.Null(milestone.CompletedAtUtc);

        milestone.SubmitClientReview(true, "Approved per site report", now.AddDays(3));
        Assert.True(milestone.ClientApproved);
        Assert.Equal("Approved per site report", milestone.ClientFeedback);
        Assert.NotNull(milestone.ClientReviewedAtUtc);
    }
}

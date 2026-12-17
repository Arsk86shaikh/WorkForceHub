using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using WorkForceHub.Domain.Entities;
using WorkForceHub.Domain.Enums;

namespace WorkForceHub.Infrastructure.Persistence.Configurations;

public sealed class ProjectMemberConfiguration : IEntityTypeConfiguration<ProjectMember>
{
    public void Configure(EntityTypeBuilder<ProjectMember> builder)
    {
        builder.ToTable("project_members");

        builder.HasKey(pm => pm.Id);

        builder.Property(pm => pm.ProjectId)
            .IsRequired();

        builder.Property(pm => pm.EmployeeId)
            .IsRequired();

        builder.Property(pm => pm.ProjectRole)
            .HasConversion<string>()
            .HasMaxLength(30)
            .HasDefaultValue(ProjectMemberRole.Member)
            .IsRequired();

        builder.Property(pm => pm.JoinedAtUtc)
            .IsRequired();

        builder.Property(pm => pm.CreatedAtUtc)
            .IsRequired();

        builder.Property(pm => pm.UpdatedAtUtc)
            .IsRequired();

        builder.HasIndex(pm => pm.ProjectId);
        builder.HasIndex(pm => pm.EmployeeId);
        builder.HasIndex(pm => new { pm.ProjectId, pm.EmployeeId })
            .IsUnique()
            .HasFilter("left_at_utc IS NULL");

        builder.HasOne<Project>()
            .WithMany()
            .HasForeignKey(pm => pm.ProjectId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<Employee>()
            .WithMany()
            .HasForeignKey(pm => pm.EmployeeId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using WorkForceHub.Domain.Entities;
using WorkForceHub.Domain.Enums;

namespace WorkForceHub.Infrastructure.Persistence.Configurations;

public sealed class WorkTaskConfiguration : IEntityTypeConfiguration<WorkTask>
{
    public void Configure(EntityTypeBuilder<WorkTask> builder)
    {
        builder.ToTable("tasks");

        builder.HasKey(t => t.Id);

        builder.Property(t => t.CompanyId)
            .IsRequired();

        builder.Property(t => t.ProjectId)
            .IsRequired();

        builder.Property(t => t.Title)
            .HasMaxLength(200)
            .IsRequired();

        builder.Property(t => t.Description)
            .HasMaxLength(2000);

        builder.Property(t => t.Status)
            .HasConversion<string>()
            .HasMaxLength(30)
            .HasDefaultValue(WorkTaskStatus.Pending)
            .IsRequired();

        builder.Property(t => t.Priority)
            .HasConversion<string>()
            .HasMaxLength(20)
            .HasDefaultValue(PriorityLevel.Medium)
            .IsRequired();

        builder.Property(t => t.RejectionReason)
            .HasMaxLength(500);

        builder.Property(t => t.HoldReason)
            .HasMaxLength(500);

        builder.Property(t => t.IsVerified)
            .HasDefaultValue(false)
            .IsRequired();

        builder.Property(t => t.VerificationNote)
            .HasMaxLength(500);

        builder.Property(t => t.CreatedAtUtc)
            .IsRequired();

        builder.Property(t => t.UpdatedAtUtc)
            .IsRequired();

        builder.HasIndex(t => t.CompanyId);
        builder.HasIndex(t => t.ProjectId);
        builder.HasIndex(t => t.WorkListId);
        builder.HasIndex(t => t.AssignedToEmployeeId);
        builder.HasIndex(t => new { t.CompanyId, t.Status });
        builder.HasIndex(t => new { t.ProjectId, t.Status });
        builder.HasIndex(t => t.DueDate);

        builder.HasOne<Company>()
            .WithMany()
            .HasForeignKey(t => t.CompanyId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<Project>()
            .WithMany()
            .HasForeignKey(t => t.ProjectId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<WorkList>()
            .WithMany()
            .HasForeignKey(t => t.WorkListId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasOne<Employee>()
            .WithMany()
            .HasForeignKey(t => t.AssignedToEmployeeId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

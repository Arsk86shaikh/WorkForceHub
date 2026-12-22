using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using WorkForceHub.Domain.Entities;
using WorkForceHub.Domain.Enums;

namespace WorkForceHub.Infrastructure.Persistence.Configurations;

public sealed class ProjectConfiguration : IEntityTypeConfiguration<Project>
{
    public void Configure(EntityTypeBuilder<Project> builder)
    {
        builder.ToTable("projects");

        builder.HasKey(p => p.Id);

        builder.Property(p => p.CompanyId)
            .IsRequired();

        builder.Property(p => p.ProjectCode)
            .HasMaxLength(30)
            .IsRequired();

        builder.Property(p => p.Name)
            .HasMaxLength(150)
            .IsRequired();

        builder.Property(p => p.Description)
            .HasMaxLength(1000);

        builder.Property(p => p.Location)
            .HasMaxLength(150);

        builder.Property(p => p.Status)
            .HasConversion<string>()
            .HasMaxLength(20)
            .HasDefaultValue(ProjectStatus.Planning)
            .IsRequired();

        builder.Property(p => p.Priority)
            .HasConversion<string>()
            .HasMaxLength(20)
            .HasDefaultValue(PriorityLevel.Medium)
            .IsRequired();

        builder.Property(p => p.Budget)
            .HasPrecision(14, 2)
            .IsRequired();

        builder.Property(p => p.CreatedAtUtc)
            .IsRequired();

        builder.Property(p => p.UpdatedAtUtc)
            .IsRequired();

        builder.HasIndex(p => p.CompanyId);
        builder.HasIndex(p => p.DepartmentId);
        builder.HasIndex(p => p.ClientId);
        builder.HasIndex(p => p.ManagerEmployeeId);
        builder.HasIndex(p => new { p.CompanyId, p.Status });
        builder.HasIndex(p => new { p.CompanyId, p.Priority });
        builder.HasIndex(p => new { p.CompanyId, p.ProjectCode })
            .IsUnique();

        builder.HasOne<Company>()
            .WithMany()
            .HasForeignKey(p => p.CompanyId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<Department>()
            .WithMany()
            .HasForeignKey(p => p.DepartmentId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<Client>()
            .WithMany()
            .HasForeignKey(p => p.ClientId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<Employee>()
            .WithMany()
            .HasForeignKey(p => p.ManagerEmployeeId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

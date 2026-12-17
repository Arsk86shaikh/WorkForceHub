using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using WorkForceHub.Domain.Entities;
using WorkForceHub.Domain.Enums;
using WorkForceHub.Infrastructure.Identity;

namespace WorkForceHub.Infrastructure.Persistence.Configurations;

public sealed class EmployeeConfiguration : IEntityTypeConfiguration<Employee>
{
    public void Configure(EntityTypeBuilder<Employee> builder)
    {
        builder.ToTable("employees");

        builder.HasKey(e => e.Id);

        builder.Property(e => e.CompanyId)
            .IsRequired();

        builder.Property(e => e.EmployeeCode)
            .HasMaxLength(30)
            .IsRequired();

        builder.Property(e => e.FullName)
            .HasMaxLength(150)
            .IsRequired();

        builder.Property(e => e.Email)
            .HasMaxLength(256)
            .IsRequired();

        builder.Property(e => e.Phone)
            .HasMaxLength(40);

        builder.Property(e => e.Designation)
            .HasMaxLength(100)
            .IsRequired();

        builder.Property(e => e.WorkLocation)
            .HasMaxLength(120);

        builder.Property(e => e.Skills)
            .HasMaxLength(500)
            .IsRequired();

        builder.Property(e => e.EmploymentStatus)
            .HasConversion<string>()
            .HasMaxLength(30)
            .HasDefaultValue(EmploymentStatus.Active)
            .IsRequired();

        builder.Property(e => e.Availability)
            .HasConversion<string>()
            .HasMaxLength(30)
            .HasDefaultValue(AvailabilityStatus.Available)
            .IsRequired();

        builder.Property(e => e.HiredAtUtc)
            .IsRequired();

        builder.Property(e => e.CreatedAtUtc)
            .IsRequired();

        builder.Property(e => e.UpdatedAtUtc)
            .IsRequired();

        builder.HasIndex(e => e.CompanyId);
        builder.HasIndex(e => e.DepartmentId);
        builder.HasIndex(e => e.ManagerEmployeeId);
        builder.HasIndex(e => new { e.CompanyId, e.EmploymentStatus });
        builder.HasIndex(e => new { e.CompanyId, e.Availability });
        builder.HasIndex(e => new { e.CompanyId, e.EmployeeCode })
            .IsUnique();
        builder.HasIndex(e => new { e.CompanyId, e.Email })
            .IsUnique();
        builder.HasIndex(e => e.UserId)
            .IsUnique()
            .HasFilter("user_id IS NOT NULL");

        builder.HasOne<Company>()
            .WithMany()
            .HasForeignKey(e => e.CompanyId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<Department>()
            .WithMany()
            .HasForeignKey(e => e.DepartmentId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<Employee>()
            .WithMany()
            .HasForeignKey(e => e.ManagerEmployeeId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<ApplicationUser>()
            .WithOne()
            .HasForeignKey<Employee>(e => e.UserId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using WorkForceHub.Domain.Entities;

namespace WorkForceHub.Infrastructure.Persistence.Configurations;

public sealed class TeamConfiguration : IEntityTypeConfiguration<Team>
{
    public void Configure(EntityTypeBuilder<Team> builder)
    {
        builder.ToTable("teams");

        builder.HasKey(t => t.Id);

        builder.Property(t => t.CompanyId)
            .IsRequired();

        builder.Property(t => t.Name)
            .HasMaxLength(120)
            .IsRequired();

        builder.Property(t => t.Description)
            .HasMaxLength(300);

        builder.Property(t => t.IsActive)
            .HasDefaultValue(true)
            .IsRequired();

        builder.Property(t => t.CreatedAtUtc)
            .IsRequired();

        builder.Property(t => t.UpdatedAtUtc)
            .IsRequired();

        builder.HasIndex(t => t.CompanyId);
        builder.HasIndex(t => t.DepartmentId);
        builder.HasIndex(t => t.TeamLeadEmployeeId);
        builder.HasIndex(t => new { t.CompanyId, t.Name })
            .IsUnique();

        builder.HasOne<Company>()
            .WithMany()
            .HasForeignKey(t => t.CompanyId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<Department>()
            .WithMany()
            .HasForeignKey(t => t.DepartmentId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<Employee>()
            .WithMany()
            .HasForeignKey(t => t.TeamLeadEmployeeId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

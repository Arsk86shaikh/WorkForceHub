using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using WorkForceHub.Domain.Entities;

namespace WorkForceHub.Infrastructure.Persistence.Configurations;

public sealed class WorkListConfiguration : IEntityTypeConfiguration<WorkList>
{
    public void Configure(EntityTypeBuilder<WorkList> builder)
    {
        builder.ToTable("work_lists");

        builder.HasKey(w => w.Id);

        builder.Property(w => w.CompanyId)
            .IsRequired();

        builder.Property(w => w.ProjectId)
            .IsRequired();

        builder.Property(w => w.Name)
            .HasMaxLength(150)
            .IsRequired();

        builder.Property(w => w.Description)
            .HasMaxLength(500);

        builder.Property(w => w.CreatedAtUtc)
            .IsRequired();

        builder.Property(w => w.UpdatedAtUtc)
            .IsRequired();

        builder.HasIndex(w => w.CompanyId);
        builder.HasIndex(w => w.ProjectId);

        builder.HasOne<Company>()
            .WithMany()
            .HasForeignKey(w => w.CompanyId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<Project>()
            .WithMany()
            .HasForeignKey(w => w.ProjectId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

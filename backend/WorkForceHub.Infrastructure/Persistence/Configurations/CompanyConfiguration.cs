using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using WorkForceHub.Domain.Entities;

namespace WorkForceHub.Infrastructure.Persistence.Configurations;

public sealed class CompanyConfiguration : IEntityTypeConfiguration<Company>
{
    public void Configure(EntityTypeBuilder<Company> builder)
    {
        builder.ToTable("companies");

        builder.HasKey(c => c.Id);

        builder.Property(c => c.Name)
            .HasMaxLength(150)
            .IsRequired();

        builder.Property(c => c.RegistrationDetails)
            .HasMaxLength(80);

        builder.Property(c => c.Timezone)
            .HasMaxLength(64)
            .IsRequired();

        builder.Property(c => c.Currency)
            .HasMaxLength(10)
            .IsRequired();

        builder.Property(c => c.PrimaryLocation)
            .HasMaxLength(150);

        builder.Property(c => c.ContactEmail)
            .HasMaxLength(256);

        builder.Property(c => c.CreatedAtUtc)
            .IsRequired();

        builder.Property(c => c.UpdatedAtUtc)
            .IsRequired();
    }
}

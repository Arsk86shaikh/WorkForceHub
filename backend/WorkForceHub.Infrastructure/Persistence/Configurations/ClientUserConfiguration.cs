using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using WorkForceHub.Domain.Entities;
using WorkForceHub.Infrastructure.Identity;

namespace WorkForceHub.Infrastructure.Persistence.Configurations;

public sealed class ClientUserConfiguration : IEntityTypeConfiguration<ClientUser>
{
    public void Configure(EntityTypeBuilder<ClientUser> builder)
    {
        builder.ToTable("client_users");

        builder.HasKey(cu => cu.Id);

        builder.Property(cu => cu.ClientId)
            .IsRequired();

        builder.Property(cu => cu.UserId)
            .IsRequired();

        builder.Property(cu => cu.IsActive)
            .HasDefaultValue(true)
            .IsRequired();

        builder.Property(cu => cu.CreatedAtUtc)
            .IsRequired();

        builder.Property(cu => cu.UpdatedAtUtc)
            .IsRequired();

        builder.HasIndex(cu => cu.ClientId);
        builder.HasIndex(cu => cu.UserId)
            .IsUnique()
            .HasFilter("is_active = TRUE");
        builder.HasIndex(cu => new { cu.ClientId, cu.UserId })
            .IsUnique();

        builder.HasOne<Client>()
            .WithMany()
            .HasForeignKey(cu => cu.ClientId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<ApplicationUser>()
            .WithMany()
            .HasForeignKey(cu => cu.UserId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

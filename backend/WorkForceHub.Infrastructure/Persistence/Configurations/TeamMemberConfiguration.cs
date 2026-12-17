using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using WorkForceHub.Domain.Entities;

namespace WorkForceHub.Infrastructure.Persistence.Configurations;

public sealed class TeamMemberConfiguration : IEntityTypeConfiguration<TeamMember>
{
    public void Configure(EntityTypeBuilder<TeamMember> builder)
    {
        builder.ToTable("team_members");

        builder.HasKey(tm => tm.Id);

        builder.Property(tm => tm.TeamId)
            .IsRequired();

        builder.Property(tm => tm.EmployeeId)
            .IsRequired();

        builder.Property(tm => tm.RoleInTeam)
            .HasMaxLength(60)
            .IsRequired();

        builder.Property(tm => tm.StartDate)
            .IsRequired();

        builder.Property(tm => tm.CreatedAtUtc)
            .IsRequired();

        builder.Property(tm => tm.UpdatedAtUtc)
            .IsRequired();

        builder.HasIndex(tm => tm.TeamId);
        builder.HasIndex(tm => tm.EmployeeId);
        builder.HasIndex(tm => new { tm.EmployeeId, tm.EndDate });
        builder.HasIndex(tm => new { tm.TeamId, tm.EmployeeId })
            .IsUnique()
            .HasFilter("end_date IS NULL");

        builder.HasOne<Team>()
            .WithMany()
            .HasForeignKey(tm => tm.TeamId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<Employee>()
            .WithMany()
            .HasForeignKey(tm => tm.EmployeeId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

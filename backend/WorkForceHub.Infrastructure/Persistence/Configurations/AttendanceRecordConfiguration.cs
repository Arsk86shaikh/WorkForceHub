using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using WorkForceHub.Domain.Entities;
using WorkForceHub.Domain.Enums;

namespace WorkForceHub.Infrastructure.Persistence.Configurations;

public sealed class AttendanceRecordConfiguration : IEntityTypeConfiguration<AttendanceRecord>
{
    public void Configure(EntityTypeBuilder<AttendanceRecord> builder)
    {
        builder.ToTable("attendance");

        builder.HasKey(a => a.Id);

        builder.Property(a => a.CompanyId)
            .IsRequired();

        builder.Property(a => a.UserId)
            .IsRequired();

        builder.Property(a => a.UserRole)
            .HasMaxLength(40)
            .IsRequired();

        builder.Property(a => a.ShiftName)
            .HasMaxLength(60)
            .HasDefaultValue("General Shift")
            .IsRequired();

        builder.Property(a => a.WorkDate)
            .IsRequired();

        builder.Property(a => a.SiteLocation)
            .HasMaxLength(150);

        builder.Property(a => a.CheckInAtUtc)
            .IsRequired();

        builder.Property(a => a.ScheduledWorkMinutes)
            .HasDefaultValue(AttendanceRecord.DefaultScheduledWorkMinutes)
            .IsRequired();

        builder.Property(a => a.LunchBreakAllowanceMinutes)
            .HasDefaultValue(AttendanceRecord.DefaultLunchBreakAllowanceMinutes)
            .IsRequired();

        builder.Property(a => a.TotalBreakMinutes)
            .HasDefaultValue(0)
            .IsRequired();

        builder.Property(a => a.GrossMinutes)
            .HasDefaultValue(0)
            .IsRequired();

        builder.Property(a => a.NetWorkMinutes)
            .HasDefaultValue(0)
            .IsRequired();

        builder.Property(a => a.ExtraHoursMinutes)
            .HasDefaultValue(0)
            .IsRequired();

        builder.Property(a => a.OvertimeMinutes)
            .HasDefaultValue(0)
            .IsRequired();

        builder.Property(a => a.OvertimeReason)
            .HasMaxLength(300);

        builder.Property(a => a.Status)
            .HasConversion<string>()
            .HasMaxLength(30)
            .HasDefaultValue(AttendanceStatus.CheckedIn)
            .IsRequired();

        builder.Property(a => a.Notes)
            .HasMaxLength(500);

        builder.Property(a => a.CreatedAtUtc)
            .IsRequired();

        builder.Property(a => a.UpdatedAtUtc)
            .IsRequired();

        builder.HasIndex(a => new { a.CompanyId, a.WorkDate });
        builder.HasIndex(a => new { a.CompanyId, a.Status });
        builder.HasIndex(a => new { a.UserId, a.WorkDate });
        builder.HasIndex(a => a.EmployeeId);

        // Enforce at most one open shift session per user at the PostgreSQL level.
        builder.HasIndex(a => a.UserId)
            .IsUnique()
            .HasDatabaseName("ux_attendance_user_open_session")
            .HasFilter("check_out_at_utc IS NULL");

        builder.HasOne<Company>()
            .WithMany()
            .HasForeignKey(a => a.CompanyId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<Employee>()
            .WithMany()
            .HasForeignKey(a => a.EmployeeId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

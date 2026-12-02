
using backend.Models.Appointments;
using backend.Models.Clients;
using backend.Models.Services;
using backend.Models.Schedule;
using Microsoft.EntityFrameworkCore;

namespace backend.Data;

public class SalonKDbContext : DbContext
{
    public SalonKDbContext(
        DbContextOptions<SalonKDbContext> options)
        : base(options)
    {
    }

    public DbSet<Client> Clients => Set<Client>();

    public DbSet<Service> Services => Set<Service>();

    public DbSet<Appointment> Appointments => Set<Appointment>();

    public DbSet<BlockedPeriod> BlockedPeriods => Set<BlockedPeriod>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<Client>(entity =>
        {
            entity.HasKey(c => c.ClientId);

            entity.Property(c => c.FullName)
                .IsRequired()
                .HasMaxLength(150);

            entity.Property(c => c.Email)
                .HasMaxLength(254);

            entity.Property(c => c.PhoneNumber)
                .IsRequired()
                .HasMaxLength(30);
        });

        modelBuilder.Entity<Service>(entity =>
        {
            entity.HasKey(s => s.ServiceId);

            entity.Property(s => s.NameFr)
                .IsRequired()
                .HasMaxLength(150);

            entity.Property(s => s.NameEn)
                .IsRequired()
                .HasMaxLength(150);

            entity.Property(s => s.DescriptionFr)
                .HasMaxLength(2000);

            entity.Property(s => s.DescriptionEn)
                .HasMaxLength(2000);

            entity.Property(s => s.Price)
                .HasPrecision(10, 2);

            entity.ToTable(table =>
            {
                table.HasCheckConstraint(
                    "CK_Service_Duration",
                    "\"DurationMinutes\" > 0");

                table.HasCheckConstraint(
                    "CK_Service_Price",
                    "\"Price\" >= 0");
            });
        });

        modelBuilder.Entity<Appointment>(entity =>
        {
            entity.HasKey(a => a.AppointmentId);

            entity.HasOne(a => a.Client)
                .WithMany()
                .HasForeignKey(a => a.ClientId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasMany(a => a.Services)
                .WithMany()
                .UsingEntity("AppointmentServices");

            entity.Property(a => a.Status)
                .HasConversion<string>()
                .HasMaxLength(30)
                .IsRequired();

            entity.Property(a => a.TotalPrice)
                .HasPrecision(10, 2);

            entity.Property(a => a.Notes)
                .HasMaxLength(2000);

            entity.HasIndex(a => a.StartTime);

            entity.HasIndex(a => a.EndTime);

            entity.HasIndex(a => a.Status);

            entity.ToTable(table =>
            {
                table.HasCheckConstraint(
                    "CK_Appointment_TimeRange",
                    "\"EndTime\" > \"StartTime\"");

                table.HasCheckConstraint(
                    "CK_Appointment_TotalPrice",
                    "\"TotalPrice\" >= 0");
            });
        });

        modelBuilder.Entity<BlockedPeriod>(entity =>
        {
            entity.HasKey(b => b.BlockedPeriodId);

            entity.Property(b => b.StartDate)
                .IsRequired();

            entity.Property(b => b.EndDate)
                .IsRequired();

            entity.Property(b => b.Reason)
                .HasMaxLength(500);

            entity.HasIndex(b => b.StartDate);

            entity.HasIndex(b => b.EndDate);

            entity.ToTable(table =>
            {
                table.HasCheckConstraint(
                    "CK_BlockedPeriod_DateRange",
                    "\"EndDate\" >= \"StartDate\"");
            });
        });
    }
}

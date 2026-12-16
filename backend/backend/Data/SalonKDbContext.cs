using backend.Models.AppointmentBooking.Appointments;
using backend.Models.AppointmentBooking.Scheduling;
using backend.Models.AppointmentBooking.Services;
using backend.Models.ArtistResourceRental.Artist;
using backend.Models.ArtistResourceRental.Reservation;
using backend.Models.ArtistResourceRental.Resource;
using backend.Models.ClientManagement;
using backend.Models.ClientManagement.Waivers;
using backend.Models.Gallery;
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

    public DbSet<ClientReport> ClientReports => Set<ClientReport>();

    public DbSet<Service> Services => Set<Service>();

    public DbSet<Artist> Artists => Set<Artist>();
    public DbSet<Appointment> Appointments => Set<Appointment>();

    public DbSet<BlockedPeriod> BlockedPeriods => Set<BlockedPeriod>();

    public DbSet<Reservation> Reservations => Set<Reservation>();
    public DbSet<Resource> Resources => Set<Resource>();

    public DbSet<GalleryImage> GalleryImages { get; set; }

    public DbSet<Waiver> Waivers => Set<Waiver>();
    public DbSet<WaiverVersion> WaiverVersions => Set<WaiverVersion>();
    public DbSet<SignedWaiver> SignedWaivers => Set<SignedWaiver>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
modelBuilder.Entity<ClientReport>(entity =>
{
    entity.HasKey(r => r.ClientReportId);

    entity.Property(r => r.ClientReportId)
        .HasConversion(
            id => (long)id.Value,
            value => new ClientReportId(checked((uint)value)))
        .ValueGeneratedOnAdd()
        .HasValueGenerator((_, _) =>
            new TemporaryUIntIdGenerator<ClientReportId>(
                value => new ClientReportId(value)));

    entity.Property(r => r.ClientId)
        .HasConversion(
            id => (long)id.Value,
            value => new ClientId(checked((uint)value)))
        .IsRequired();

    entity.Property(r => r.Reason)
        .HasConversion<string>()
        .HasMaxLength(30)
        .IsRequired();

    entity.Property(r => r.Notes)
        .HasMaxLength(2000);

    entity.Property(r => r.CreatedAt)
        .IsRequired();

    entity.HasOne(r => r.Client)
        .WithMany()
        .HasForeignKey(r => r.ClientId)
        .OnDelete(DeleteBehavior.Restrict);

    entity.HasIndex(r => r.ClientId);
});
        modelBuilder.Entity<Client>(entity =>
        {
            entity.HasKey(c => c.ClientId);

            entity.Property(c => c.ClientId)
                .HasConversion(
                    id => (long)id.Value,
                    value => new ClientId(checked((uint)value)))
                .ValueGeneratedOnAdd()
                .HasValueGenerator((_, _) =>
                    new TemporaryUIntIdGenerator<ClientId>(
                        value => new ClientId(value)));

            entity.Property(c => c.FullName)
                .IsRequired()
                .HasMaxLength(150);

            entity.Property(c => c.Email)
                .IsRequired()
                .HasMaxLength(254);

            entity.Property(c => c.PhoneNumber)
                .HasMaxLength(16);

            entity.Property(c => c.Notes)
                .HasMaxLength(2000);

            entity.Property(c => c.Status)
                .HasConversion<string>()
                .HasMaxLength(30)
                .IsRequired();

            entity.Property(c => c.NotificationPreference)
                .HasConversion<string>()
                .HasMaxLength(30)
                .IsRequired();

            entity.Property(c => c.AuthUserId)
                .HasMaxLength(128);

            entity.HasIndex(c => c.AuthUserId)
                .IsUnique();
        });

        modelBuilder.Entity<Artist>(entity =>
        {
            entity.HasKey(a => a.ArtistId);

            entity.Property(a => a.ArtistId)
                .HasConversion(
                    id => (long)id.Value,
                    value => new ArtistId(
                        checked((uint)value)))
                .ValueGeneratedOnAdd()
                .HasValueGenerator((_, _) =>
                    new TemporaryUIntIdGenerator<ArtistId>(
                        value => new ArtistId(value)));

            entity.Property(a => a.Notes)
                .HasMaxLength(2000);

            entity.Property(a => a.Name)
                .IsRequired()
                .HasMaxLength(150);

            entity.Property(a => a.PhoneNumber)
                .IsRequired()
                .HasMaxLength(16);

            entity.Property(c => c.Email)
                .IsRequired()
                .HasMaxLength(254);

            entity.Property(a => a.IsAuthorized)
                .IsRequired();

            entity.Property(a => a.AuthUserId)
                .HasMaxLength(128);

            entity.HasIndex(a => a.AuthUserId)
                .IsUnique();
        });

        modelBuilder.Entity<Service>(entity =>
        {
            entity.HasKey(s => s.ServiceId);

            entity.Property(s => s.ServiceId)
                .HasConversion(
                    id => (long)id.Value,
                    value => new ServiceId(checked((uint)value)))
                .ValueGeneratedOnAdd()
                .HasValueGenerator((_, _) =>
                    new TemporaryUIntIdGenerator<ServiceId>(
                        value => new ServiceId(value)));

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

            entity.Property(s => s.Duration)
                .HasConversion(
                    duration => duration.Duration,
                    value => new ServiceDuration(value));

            entity.Property(s => s.Price)
                .HasConversion(
                    price => price.Amount,
                    value => new ServicePrice(value))
                .HasPrecision(10, 2);

            entity.Property(s => s.resourceNeeded)
                .HasColumnType("integer[]")
                .IsRequired();

            // Assign waiver to service: a service can require several waivers.
            // A waiver that a service requires cannot be deleted.
            entity.HasMany(s => s.RequiredWaivers)
                .WithMany()
                .UsingEntity<Dictionary<string, object>>(
                    "ServiceWaivers",
                    waiver => waiver.HasOne<Waiver>()
                        .WithMany()
                        .HasForeignKey("WaiverId")
                        .OnDelete(DeleteBehavior.Restrict),
                    service => service.HasOne<Service>()
                        .WithMany()
                        .HasForeignKey("ServiceId")
                        .OnDelete(DeleteBehavior.Cascade));

            entity.ToTable(table =>
            {
                table.HasCheckConstraint(
                    "CK_Service_Duration",
                    "\"Duration\" > 0");

                table.HasCheckConstraint(
                    "CK_Service_Price",
                    "\"Price\" >= 0");
            });
        });

        modelBuilder.Entity<Waiver>(entity =>
        {
            entity.HasKey(w => w.WaiverId);

            entity.Property(w => w.WaiverId)
                .HasConversion(
                    id => (long)id.Value,
                    value => new WaiverId(checked((uint)value)))
                .ValueGeneratedOnAdd()
                .HasValueGenerator((_, _) =>
                    new TemporaryUIntIdGenerator<WaiverId>(
                        value => new WaiverId(value)));

            entity.Property(w => w.CreatedAt)
                .IsRequired();

            entity.HasMany(w => w.Versions)
                .WithOne()
                .HasForeignKey(v => v.WaiverId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.Ignore(w => w.CurrentVersion);
        });

        // Waiver versions are immutable: the AddWaivers migration also adds a
        // trigger (TR_WaiverVersions_Immutable) that refuses UPDATE and DELETE.
        modelBuilder.Entity<WaiverVersion>(entity =>
        {
            entity.HasKey(v => v.WaiverVersionId);

            entity.Property(v => v.WaiverVersionId)
                .HasConversion(
                    id => (long)id.Value,
                    value => new WaiverVersionId(checked((uint)value)))
                .ValueGeneratedOnAdd()
                .HasValueGenerator((_, _) =>
                    new TemporaryUIntIdGenerator<WaiverVersionId>(
                        value => new WaiverVersionId(value)));

            entity.Property(v => v.WaiverId)
                .HasConversion(
                    id => (long)id.Value,
                    value => new WaiverId(checked((uint)value)));

            entity.Property(v => v.TitleFr)
                .IsRequired()
                .HasMaxLength(150);

            entity.Property(v => v.TitleEn)
                .IsRequired()
                .HasMaxLength(150);

            entity.Property(v => v.BodyFr)
                .IsRequired()
                .HasMaxLength(20000);

            entity.Property(v => v.BodyEn)
                .IsRequired()
                .HasMaxLength(20000);

            entity.Property(v => v.CreatedAt)
                .IsRequired();

            entity.HasIndex(v => new { v.WaiverId, v.VersionNumber })
                .IsUnique();

            entity.ToTable(table =>
            {
                table.HasCheckConstraint(
                    "CK_WaiverVersion_VersionNumber",
                    "\"VersionNumber\" >= 1");
            });
        });

        // Fill out waiver: a waiver a client signed, for one exact template version
        // (WaiverId, TemplateVersion). Signed waivers are immutable too: the
        // AddSignedWaivers migration adds a trigger (TR_SignedWaivers_Immutable) that
        // refuses UPDATE and DELETE.
        modelBuilder.Entity<SignedWaiver>(entity =>
        {
            entity.HasKey(s => s.SignedWaiverId);

            entity.Property(s => s.SignedWaiverId)
                .HasConversion(
                    id => (long)id.Value,
                    value => new SignedWaiverId(checked((uint)value)))
                .ValueGeneratedOnAdd()
                .HasValueGenerator((_, _) =>
                    new TemporaryUIntIdGenerator<SignedWaiverId>(
                        value => new SignedWaiverId(value)));

            entity.Property(s => s.ClientId)
                .HasConversion(
                    id => (long)id.Value,
                    value => new ClientId(checked((uint)value)));

            entity.Property(s => s.WaiverId)
                .HasConversion(
                    id => (long)id.Value,
                    value => new WaiverId(checked((uint)value)));

            entity.HasOne<Client>()
                .WithMany()
                .HasForeignKey(s => s.ClientId)
                .OnDelete(DeleteBehavior.Restrict);

            // The version signed: waiverId and templateVersion, as in the DDD.
            entity.HasOne(s => s.WaiverVersion)
                .WithMany()
                .HasForeignKey(s => new { s.WaiverId, s.TemplateVersion })
                .HasPrincipalKey(v => new { v.WaiverId, v.VersionNumber })
                .OnDelete(DeleteBehavior.Restrict);

            entity.Property(s => s.Signature)
                .HasConversion(
                    signature => signature.SignatureData,
                    value => new Signature(value))
                .IsRequired()
                .HasMaxLength(Signature.MaxLength);

            entity.Property(s => s.Language)
                .IsRequired()
                .HasMaxLength(2);

            entity.Property(s => s.SignedDate)
                .IsRequired();

            // A client signs a template version once; that signed waiver is reused.
            entity.HasIndex(s => new { s.ClientId, s.WaiverId, s.TemplateVersion })
                .IsUnique();

            entity.ToTable(table =>
            {
                table.HasCheckConstraint(
                    "CK_SignedWaiver_Language",
                    "\"Language\" IN ('fr', 'en')");
            });
        });

        modelBuilder.Entity<Appointment>(entity =>
        {
            entity.HasKey(a => a.AppointmentId);

            entity.Property(a => a.AppointmentId)
                .HasConversion(
                    id => (long)id.Value,
                    value => new AppointmentId(checked((uint)value)))
                .ValueGeneratedOnAdd()
                .HasValueGenerator((_, _) =>
                    new TemporaryUIntIdGenerator<AppointmentId>(
                        value => new AppointmentId(value)));

            entity.Property(a => a.ClientId)
                .HasConversion(
                    id => (long)id.Value,
                    value => new ClientId(checked((uint)value)));

            entity.HasOne(a => a.Client)
                .WithMany()
                .HasForeignKey(a => a.ClientId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasMany(a => a.Services)
                .WithMany()
                .UsingEntity<Dictionary<string, object>>(
                    "AppointmentServices",
                    service => service.HasOne<Service>()
                        .WithMany()
                        .HasForeignKey("ServicesServiceId")
                        .OnDelete(DeleteBehavior.Restrict),
                    appointment => appointment.HasOne<Appointment>()
                        .WithMany()
                        .HasForeignKey("AppointmentId")
                        .OnDelete(DeleteBehavior.Cascade));

            entity.Ignore(a => a.AppointmentEndTime);

            entity.Property(a => a.Duration)
                .HasPrecision(10, 2);

            entity.Property(a => a.Status)
                .HasConversion<string>()
                .HasMaxLength(30)
                .IsRequired();

            entity.Property(a => a.TotalPrice)
                .HasPrecision(10, 2);

            entity.Property(a => a.Notes)
                .HasMaxLength(2000);

            entity.HasIndex(a => a.AppointmentStartTime);

            entity.HasIndex(a => a.Status);

            entity.HasMany(a => a.Resources)
                .WithMany()
                .UsingEntity<Dictionary<string, object>>(
                    "AppointmentResources",
                    resource => resource.HasOne<Resource>()
                        .WithMany()
                        .HasForeignKey("ResourceId")
                        .OnDelete(DeleteBehavior.Restrict),
                    appointment => appointment.HasOne<Appointment>()
                        .WithMany()
                        .HasForeignKey("AppointmentId")
                        .OnDelete(DeleteBehavior.Cascade));

            entity.ToTable(table =>
            {
                table.HasCheckConstraint(
                    "CK_Appointment_Duration",
                    "\"Duration\" > 0");

                table.HasCheckConstraint(
                    "CK_Appointment_TotalPrice",
                    "\"TotalPrice\" >= 0");
            });
        });

        modelBuilder.Entity<BlockedPeriod>(entity =>
        {
            entity.HasKey(b => b.BlockedPeriodId);

            entity.Property(b => b.BlockedPeriodId)
                .HasConversion(
                    id => (long)id.Value,
                    value => new BlockedPeriodId(checked((uint)value)))
                .ValueGeneratedOnAdd()
                .HasValueGenerator((_, _) =>
                    new TemporaryUIntIdGenerator<BlockedPeriodId>(
                        value => new BlockedPeriodId(value)));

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

        modelBuilder.Entity<Reservation>(entity =>
        {
            entity.HasKey(r => r.reservationId);

            entity.Property(r => r.reservationId)
                .HasConversion(
                    id => (long)id.Value,
                    value => new ReservationId(checked((uint)value)))
                .ValueGeneratedOnAdd()
                .HasValueGenerator((_, _) =>
                    new TemporaryUIntIdGenerator<ReservationId>(
                        value => new ReservationId(value)));

            entity.Property(r => r.artistId)
                .HasConversion(
                    id => (long)id.Value,
                    value => new ArtistId(checked((uint)value)))
                .IsRequired();

            entity.Property(r => r.resourceId)
                .HasConversion(
                    id => (long)id.Value,
                    value => new ResourceId(checked((uint)value)))
                .IsRequired();

            entity.HasOne<Artist>()
                .WithMany()
                .HasForeignKey(r => r.artistId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne<Resource>()
                .WithMany()
                .HasForeignKey(r => r.resourceId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.Property(r => r.reservationDateTime)
                .IsRequired();

            entity.Property(r => r.endDateTime)
                .IsRequired();

            entity.Property(r => r.note)
                .HasMaxLength(300);

            entity.Property(r => r.status)
                .HasConversion<string>()
                .HasMaxLength(30)
                .IsRequired();

            entity.HasIndex(r => r.resourceId);
            entity.HasIndex(r => r.artistId);
            entity.HasIndex(r => r.reservationDateTime);
            entity.HasIndex(r => r.endDateTime);
        });

        modelBuilder.Entity<Resource>(entity =>
        {
            entity.HasKey(r => r.resourceId);

            entity.Property(r => r.resourceId)
                .HasConversion(
                    id => (long)id.Value,
                    value => new ResourceId(checked((uint)value)))
                .ValueGeneratedOnAdd()
                .HasValueGenerator((_, _) =>
                    new TemporaryUIntIdGenerator<ResourceId>(
                        value => new ResourceId(value)));

            entity.Property(r => r.resourceType)
                .HasConversion<string>()
                .HasMaxLength(30)
                .IsRequired();

            entity.Property(r => r.availabilityStatus)
                .HasConversion<string>()
                .HasMaxLength(30)
                .IsRequired();

            entity.HasIndex(r => r.resourceType);
            entity.HasIndex(r => r.availabilityStatus);
        });

        modelBuilder.Entity<GalleryImage>(entity =>
        {
            entity.HasKey(x => x.Id);

            entity.Property(x => x.Id)
                .HasConversion(
                    id => (long)id,
                    value => checked((uint)value))
                .ValueGeneratedOnAdd()
                .HasValueGenerator((_, _) =>
                    new TemporaryUIntIdGenerator<uint>(
                        value => value));

            entity.HasIndex(x => x.PublicId)
                .IsUnique();

            entity.Property(x => x.PublicId)
                .IsRequired()
                .HasMaxLength(255);

            entity.Property(x => x.Url)
                .IsRequired()
                .HasMaxLength(2048);

            entity.Property(x => x.Description)
                .HasMaxLength(500);

            entity.Property(x => x.UploadedBy)
                .IsRequired()
                .HasMaxLength(255);
        });
    }
}
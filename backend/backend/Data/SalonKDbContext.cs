using backend.Domain;
using Microsoft.EntityFrameworkCore;

namespace backend.Data;

/// <summary>Entity Framework Core context for the SalonK PostgreSQL database (Figure 4-4, Figure 4-5).</summary>
public sealed class SalonKDbContext(DbContextOptions<SalonKDbContext> options) : DbContext(options)
{
    public DbSet<Service> Services => Set<Service>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        // services table (Figure 4-5) holding the Service aggregate (Figure 5-11).
        modelBuilder.Entity<Service>(service =>
        {
            service.ToTable("services");
            service.HasKey(s => s.ServiceId);

            service.Property(s => s.ServiceId)
                .HasColumnName("service_id")
                .HasConversion(id => (long)id.Value, value => new ServiceId((uint)value))
                .UseIdentityByDefaultColumn();

            service.Property(s => s.Name)
                .HasColumnName("name")
                .IsRequired();

            service.Property(s => s.Description)
                .HasColumnName("description")
                .IsRequired();

            service.Property(s => s.Duration)
                .HasColumnName("duration")
                .HasConversion(duration => duration.Minutes, minutes => new ServiceDuration(minutes));

            service.Property(s => s.Price)
                .HasColumnName("price")
                .HasConversion(price => price.Amount, amount => new ServicePrice(amount))
                .HasPrecision(10, 2);

            service.Property(s => s.Active)
                .HasColumnName("active");
        });
    }
}

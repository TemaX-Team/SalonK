using backend.Models.Appointments;
using backend.Models.Clients;
using backend.Models.Reservations.Artists;
using backend.Models.Reservations.Reservation;
using backend.Models.Reservations.Resources;
using backend.Models.Services;
using Microsoft.EntityFrameworkCore;

namespace backend.Data;

public static class DevelopmentDataSeeder
{
    private static readonly TimeZoneInfo SalonTimeZone =
        TimeZoneInfo.FindSystemTimeZoneById("America/Toronto");

    private const string SeedArtistEmail = "seed.artist@salonk.test";

    public static async Task SeedAsync(SalonKDbContext context)
    {
        var tuesday = GetNextTuesday();

        await SeedResourcesAsync(context);
        var artist = await SeedArtistAsync(context);
        await SeedAppointmentsAsync(context, tuesday);
        await SeedReservationsAsync(context, artist, tuesday);
    }

    private static DateOnly GetNextTuesday()
    {
        var today = DateOnly.FromDateTime(
            TimeZoneInfo.ConvertTime(
                DateTimeOffset.UtcNow, SalonTimeZone).DateTime);

        var daysUntilTuesday =
            ((int)DayOfWeek.Tuesday - (int)today.DayOfWeek + 7) % 7;

        return today.AddDays(daysUntilTuesday);
    }

    private static DateTime AtUtc(DateOnly date, int hour, int minute = 0)
    {
        var local = date.ToDateTime(
            new TimeOnly(hour, minute),
            DateTimeKind.Unspecified);

        return TimeZoneInfo.ConvertTimeToUtc(local, SalonTimeZone);
    }

    private static async Task SeedResourcesAsync(SalonKDbContext context)
    {
        if (await context.Resources.AnyAsync())
            return;

        var resources = new List<Resource>
        {
            new()
            {
                resourceType = ResourceType.Chair,
                availabilityStatus = ResourceAvailabilityStatus.Available
            },
            new()
            {
                resourceType = ResourceType.Bed,
                availabilityStatus = ResourceAvailabilityStatus.Available
            }
        };

        await context.Resources.AddRangeAsync(resources);
        await context.SaveChangesAsync();
    }

    private static async Task<Artist> SeedArtistAsync(SalonKDbContext context)
    {
        var artist = await context.Artists
            .FirstOrDefaultAsync(a => a.Email == SeedArtistEmail);

        if (artist is not null)
            return artist;

        artist = new Artist
        {
            Name = "Camille Test",
            Email = SeedArtistEmail,
            PhoneNumber = "5145551234",
            IsAuthorized = true
        };

        await context.Artists.AddAsync(artist);
        await context.SaveChangesAsync();

        return artist;
    }


    private static async Task SeedAppointmentsAsync(
        SalonKDbContext context,
        DateOnly tuesday)
    {
        if (await context.Appointments.AnyAsync())
            return;

        var resources = await context.Resources
            .OrderBy(r => r.resourceId)
            .ToListAsync();

        var chair = resources.FirstOrDefault(
            r => r.resourceType == ResourceType.Chair);

        var bed = resources.FirstOrDefault(
            r => r.resourceType == ResourceType.Bed);

        if (chair is null || bed is null)
        {
            throw new InvalidOperationException(
                "Development seed requires one chair and one bed.");
        }

        var clients = new List<Client>
    {
        new()
        {
            FullName = "Sophie Tremblay",
            Email = "sophie@example.com",
            PhoneNumber = "514-555-0101"
        },
        new()
        {
            FullName = "Emma Gagnon",
            Email = "emma@example.com",
            PhoneNumber = "514-555-0102"
        },
        new()
        {
            FullName = "Olivia Roy",
            Email = "olivia@example.com",
            PhoneNumber = "514-555-0103"
        },
        new()
        {
            FullName = "Charlotte Bouchard",
            Email = "charlotte@example.com",
            PhoneNumber = "514-555-0104"
        }
    };

        var services = new List<Service>
    {
        new()
        {
            NameFr = "Maquillage",
            NameEn = "Makeup",
            Duration = new ServiceDuration(60),
            Price = new ServicePrice(85.00m),
            resourceNeeded = new List<ResourceType>
            {
                ResourceType.Chair
            }
        },
        new()
        {
            NameFr = "Coiffure",
            NameEn = "Hairstyling",
            Duration = new ServiceDuration(45),
            Price = new ServicePrice(65.00m),
            resourceNeeded = new List<ResourceType>
            {
                ResourceType.Chair
            }
        },
        new()
        {
            NameFr = "Extensions de cils",
            NameEn = "Eyelash Extensions",
            Duration = new ServiceDuration(90),
            Price = new ServicePrice(120.00m),
            resourceNeeded = new List<ResourceType>
            {
                ResourceType.Chair,
                ResourceType.Bed
            }
        },
        new()
        {
            NameFr = "Manucure",
            NameEn = "Manicure",
            Duration = new ServiceDuration(45),
            Price = new ServicePrice(50.00m),
            resourceNeeded = new List<ResourceType>
            {
                ResourceType.Chair
            }
        }
    };

        List<Resource> GetRequiredResources(
            IEnumerable<Service> appointmentServices)
        {
            var requiredTypes = appointmentServices
                .SelectMany(s => s.resourceNeeded)
                .Distinct()
                .ToList();

            return requiredTypes.Select(type => type switch
            {
                ResourceType.Chair => chair!,
                ResourceType.Bed => bed!,
                _ => throw new InvalidOperationException(
                    $"Unsupported resource type: {type}")
            }).ToList();
        }

        var appointments = new List<Appointment>
    {
        new()
        {
            Client = clients[0],
            Services = new List<Service> { services[0] },
            AppointmentStartTime = AtUtc(tuesday, 9),
            Duration = 60,
            Status = AppointmentStatus.Paid,
            TotalPrice = 85.00m
        },
        new()
        {
            Client = clients[1],
            Services = new List<Service> { services[2] },
            AppointmentStartTime = AtUtc(tuesday, 10, 30),
            Duration = 90,
            Status = AppointmentStatus.Booked,
            TotalPrice = 120.00m
        },
        new()
        {
            Client = clients[2],
            Services = new List<Service> { services[3] },
            AppointmentStartTime = AtUtc(tuesday, 13),
            Duration = 45,
            Status = AppointmentStatus.Cancelled,
            TotalPrice = 50.00m
        },
        new()
        {
            Client = clients[3],
            Services = new List<Service>
            {
                services[0],
                services[1]
            },
            AppointmentStartTime = AtUtc(tuesday, 14),
            Duration = 105,
            Status = AppointmentStatus.Paid,
            TotalPrice = 150.00m,
            Notes = "Development appointment with multiple services."
        },
        new()
        {
            Client = clients[0],
            Services = new List<Service> { services[1] },
            AppointmentStartTime = AtUtc(tuesday.AddDays(1), 11),
            Duration = 45,
            Status = AppointmentStatus.Paid,
            TotalPrice = 65.00m
        },
        new()
        {
            Client = clients[1],
            Services = new List<Service> { services[3] },
            AppointmentStartTime = AtUtc(tuesday.AddDays(3), 10),
            Duration = 45,
            Status = AppointmentStatus.Booked,
            TotalPrice = 50.00m
        }
    };

        foreach (var appointment in appointments)
        {
            appointment.Resources = GetRequiredResources(
                appointment.Services);
        }

        await context.Clients.AddRangeAsync(clients);
        await context.Services.AddRangeAsync(services);
        await context.Appointments.AddRangeAsync(appointments);
        await context.SaveChangesAsync();
    }


    private static async Task SeedReservationsAsync(
        SalonKDbContext context,
        Artist artist,
        DateOnly tuesday)
    {
        if (await context.Reservations.AnyAsync())
            return;

        var chairs = await context.Resources
            .AsNoTracking()
            .Where(r => r.resourceType == ResourceType.Chair)
            .OrderBy(r => r.resourceId)
            .ToListAsync();

        var beds = await context.Resources
            .AsNoTracking()
            .Where(r => r.resourceType == ResourceType.Bed)
            .OrderBy(r => r.resourceId)
            .ToListAsync();

        if (chairs.Count < 1 || beds.Count < 1)
        {
            throw new InvalidOperationException(
                "Development seed requires at least one chair and one bed.");
        }

        var reservations = new List<Reservation>
        {
            new()
            {
                artistId = artist.ArtistId,
                resourceId = chairs[0].resourceId,
                reservationDateTime = AtUtc(tuesday, 10),
                endDateTime = AtUtc(tuesday, 11),
                status = ReservationStatus.Active,
                note = "Sample chair reservation"
            },
            new()
            {
                artistId = artist.ArtistId,
                resourceId = beds[0].resourceId,
                reservationDateTime = AtUtc(tuesday, 11),
                endDateTime = AtUtc(tuesday, 12, 30),
                status = ReservationStatus.Active
            },
            new()
            {
                artistId = artist.ArtistId,
                resourceId = chairs[0].resourceId,
                reservationDateTime = AtUtc(tuesday, 13),
                endDateTime = AtUtc(tuesday, 14),
                status = ReservationStatus.Active
            },
            new()
            {
                artistId = artist.ArtistId,
                resourceId = chairs[0].resourceId,
                reservationDateTime = AtUtc(tuesday, 15),
                endDateTime = AtUtc(tuesday, 16),
                status = ReservationStatus.Cancelled
            }
        };

        await context.Reservations.AddRangeAsync(reservations);
        await context.SaveChangesAsync();
    }
}

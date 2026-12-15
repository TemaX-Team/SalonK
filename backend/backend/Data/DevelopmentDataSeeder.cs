using backend.Models.AppointmentBooking.Appointments;
using backend.Models.ClientManagement;
using backend.Models.ArtistResourceRental.Artist;
using backend.Models.ArtistResourceRental.Reservation;
using backend.Models.ArtistResourceRental.Resource;
using backend.Models.AppointmentBooking.Services;
using backend.Models.ClientManagement.Waivers;
using Microsoft.EntityFrameworkCore;

namespace backend.Data;

public static class DevelopmentDataSeeder
{
    public const string MariaEmail = "maria@example.com";
    private const string SeedArtistEmail = "cam@email.com";
    public const string LashWaiverTitleFr = "Extensions de cils";
    public const string AllergyWaiverTitleFr = "Allergies et consentement";
    private const string SeedArtistEmail = "seed.artist@salonk.test";
    private static readonly TimeZoneInfo SalonTimeZone =
        TimeZoneInfo.FindSystemTimeZoneById("America/Toronto");

    /// <param name="mariaAuthUserId">
    /// Auth0 user id ("sub") of the test login to link to Maria, from the
    /// DevelopmentData:MariaAuthUserId setting. Null leaves her unlinked.
    /// </param>
    public static async Task SeedAsync(
        SalonKDbContext context,
        string? mariaAuthUserId = null,
        string? artistAuthUserId = null)
    {
        await SeedScheduleDataAsync(context, artistAuthUserId);
        await SeedMariaAsync(context, mariaAuthUserId);
        await SeedWaiversAsync(context);
    }

    /// <summary>
    /// Sample waivers (version 1), so services can require one before the owner
    /// writes their own. Seeded on their own, only when there are none, so existing
    /// development databases get them too. Written as informed consent: in Quebec,
    /// a business cannot exclude its liability for bodily injury (C.c.Q. art. 1474).
    /// </summary>
    private static async Task SeedWaiversAsync(SalonKDbContext context)
    {
        if (await context.Waivers.AnyAsync())
            return;

        var now = DateTimeOffset.UtcNow;

        context.Waivers.AddRange(
            SampleWaiver(
                now,
                LashWaiverTitleFr,
                "Eyelash extensions",
                "Je comprends que la pose d'extensions de cils peut causer une irritation des yeux ou une réaction allergique à la colle. " +
                "J'ai informé l'artiste de toute allergie, infection ou chirurgie récente aux yeux. " +
                "Je suivrai les consignes d'entretien qui m'ont été expliquées. (exemple)",
                "I understand that eyelash extensions can cause eye irritation or an allergic reaction to the glue. " +
                "I have told the artist about any allergy, infection or recent eye surgery. " +
                "I will follow the aftercare instructions explained to me. (example)"),
            SampleWaiver(
                now,
                AllergyWaiverTitleFr,
                "Allergies and consent",
                "J'ai informé le salon de mes allergies et problèmes de peau connus. " +
                "Je comprends que certains produits peuvent causer une réaction, et je consens au service choisi. " +
                "Les renseignements que j'ai donnés sont exacts. (exemple)",
                "I have told the salon about my known allergies and skin conditions. " +
                "I understand that some products can cause a reaction, and I consent to the chosen service. " +
                "The information I gave is accurate. (example)"));

        await context.SaveChangesAsync();
    }

    private static Waiver SampleWaiver(
        DateTimeOffset now,
        string titleFr,
        string titleEn,
        string bodyFr,
        string bodyEn) => new()
    {
        CreatedAt = now,
        Active = true,
        Versions =
        [
            new WaiverVersion
            {
                VersionNumber = 1,
                TitleFr = titleFr,
                TitleEn = titleEn,
                BodyFr = bodyFr,
                BodyEn = bodyEn,
                CreatedAt = now,
            },
        ],
    };

    /// <summary>
    /// Maria is the test Client used for the client login (SLK-65).
    /// Seeded on its own so existing development databases get her too.
    /// </summary>
    private static async Task SeedMariaAsync(
        SalonKDbContext context,
        string? mariaAuthUserId)
    {
        var maria = await context.Clients
            .FirstOrDefaultAsync(c => c.Email == MariaEmail);

        if (maria is not null)
        {
            if (!string.IsNullOrWhiteSpace(mariaAuthUserId) &&
                maria.AuthUserId != mariaAuthUserId)
            {
                maria.AuthUserId = mariaAuthUserId;
                await context.SaveChangesAsync();
            }

            return;
        }

        maria = new Client
        {
            FullName = "Maria Garcia",
            Email = MariaEmail,
            PhoneNumber = "514-555-0105",
            Status = ClientStatus.Active,
            NotificationPreference = NotificationPreference.Email,
            AuthUserId = string.IsNullOrWhiteSpace(mariaAuthUserId)
                ? null
                : mariaAuthUserId
        };

        var services = await context.Services.ToListAsync();

        var hairstyling = services.FirstOrDefault(s => s.NameEn == "Hairstyling")
            ?? services.FirstOrDefault();
        var manicure = services.FirstOrDefault(s => s.NameEn == "Manicure")
            ?? services.FirstOrDefault();

        context.Clients.Add(maria);

        if (hairstyling is not null && manicure is not null)
        {
            var timeZone = SalonTimeZone;

            var today = DateOnly.FromDateTime(
                TimeZoneInfo.ConvertTime(
                    DateTimeOffset.UtcNow,
                    timeZone).DateTime);

            DateTimeOffset At(DateOnly date, int hour, int minute)
            {
                var local = date.ToDateTime(new TimeOnly(hour, minute));

                return new DateTimeOffset(
                    TimeZoneInfo.ConvertTimeToUtc(local, timeZone),
                    TimeSpan.Zero);
            }

            var chair = await context.Resources
                .FirstOrDefaultAsync(r => r.resourceType == ResourceType.Chair)
                ?? throw new InvalidOperationException(
                    "Development seed requires one chair for Maria's appointments.");

            context.Appointments.AddRange(
                new Appointment
                {
                    Client = maria,
                    Services = new List<Service> { hairstyling },
                    Resources = new List<Resource> { chair },
                    AppointmentStartTime = At(today.AddDays(-7), 15, 0),
                    Duration = hairstyling.Duration.Duration,
                    Status = AppointmentStatus.Paid,
                    TotalPrice = hairstyling.Price.Amount
                },
                new Appointment
                {
                    Client = maria,
                    Services = new List<Service> { manicure },
                    Resources = new List<Resource> { chair },
                    AppointmentStartTime = At(today.AddDays(5), 13, 30),
                    Duration = manicure.Duration.Duration,
                    Status = AppointmentStatus.Booked,
                    TotalPrice = manicure.Price.Amount,
                    Notes = "Development appointment for Maria (client login)."
                });
        }

        await context.SaveChangesAsync();
    }

    private static async Task SeedScheduleDataAsync(
    SalonKDbContext context,
    string? artistAuthUserId)
    {
        var tuesday = GetNextTuesday();

        await SeedResourcesAsync(context);

        var artist = await SeedArtistAsync(context, artistAuthUserId);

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

    private static DateTimeOffset AtUtc(
    DateOnly date, int hour, int minute = 0)
    {
        var local = date.ToDateTime(
            new TimeOnly(hour, minute),
            DateTimeKind.Unspecified);

        return new DateTimeOffset(
            TimeZoneInfo.ConvertTimeToUtc(local, SalonTimeZone),
            TimeSpan.Zero);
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


    private static async Task<Artist> SeedArtistAsync(
        SalonKDbContext context,
        string? artistAuthUserId)
    {
        if (!string.IsNullOrWhiteSpace(artistAuthUserId))
        {
            var linkedArtist = await context.Artists
                .FirstOrDefaultAsync(a => a.AuthUserId == artistAuthUserId);

            if (linkedArtist is not null)
            {
                if (!linkedArtist.IsAuthorized)
                {
                    linkedArtist.IsAuthorized = true;
                    await context.SaveChangesAsync();
                }

                return linkedArtist;
            }
        }
        var artist = await context.Artists
            .FirstOrDefaultAsync(a => a.Email == SeedArtistEmail);

        if (artist is not null)
        {
            if (!artist.IsAuthorized)
            {
                artist.IsAuthorized = true;
                await context.SaveChangesAsync();
            }
            if (!string.IsNullOrWhiteSpace(artistAuthUserId) &&
                artist.AuthUserId != artistAuthUserId)
            {
                var alreadyLinked = await context.Artists.AnyAsync(
                    a => a.AuthUserId == artistAuthUserId &&
                         a.ArtistId != artist.ArtistId);

                if (alreadyLinked)
                {
                    throw new InvalidOperationException(
                        "Development Artist Auth0 ID is already linked to another artist.");
                }

                artist.AuthUserId = artistAuthUserId;
                await context.SaveChangesAsync();
            }

            return artist;
        }

        artist = new Artist
        {
            Name = "Camille Test",
            Email = SeedArtistEmail,
            PhoneNumber = "5145551234",
            IsAuthorized = true,
            AuthUserId = string.IsNullOrWhiteSpace(artistAuthUserId)
                ? null
                : artistAuthUserId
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
                DescriptionFr = "Maquillage complet pour toute occasion (exemple).",
                DescriptionEn = "Full makeup for any occasion (example).",
                Duration = new ServiceDuration(60),
                Price = new ServicePrice(85.00m),
                resourceNeeded = new List<ResourceType> { ResourceType.Chair }
            },
            new()
            {
                NameFr = "Coiffure",
                NameEn = "Hairstyling",
                DescriptionFr = "Mise en plis et coiffure (exemple).",
                DescriptionEn = "Styling and blow-dry (example).",
                Duration = new ServiceDuration(45),
                Price = new ServicePrice(65.00m),
                resourceNeeded = new List<ResourceType> { ResourceType.Chair }
            },
            new()
            {
                NameFr = "Extensions de cils",
                NameEn = "Eyelash Extensions",
                DescriptionFr = "Pose d'extensions de cils classiques (exemple).",
                DescriptionEn = "Classic eyelash extensions (example).",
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
                DescriptionFr = "Soin des ongles et vernis (exemple).",
                DescriptionEn = "Nail care and polish (example).",
                Duration = new ServiceDuration(45),
                Price = new ServicePrice(50.00m),
                resourceNeeded = new List<ResourceType> { ResourceType.Chair }
            },
            // Preserve SLK-65 inactive service for catalogue tests.
            new()
            {
                NameFr = "Service retiré",
                NameEn = "Retired service",
                DescriptionFr = "Service qui n'est plus offert (exemple).",
                DescriptionEn = "Service no longer offered (example).",
                Duration = new ServiceDuration(30),
                Price = new ServicePrice(40.00m),
                Active = false,
                resourceNeeded = new List<ResourceType>()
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
        var dayStart = AtUtc(tuesday, 0);
        var dayEnd = AtUtc(tuesday.AddDays(1), 0);

        var hasArtistReservations =
            await context.Reservations.AnyAsync(r =>
                r.artistId == artist.ArtistId &&
                r.reservationDateTime >= dayStart &&
                r.reservationDateTime < dayEnd &&
                r.status == ReservationStatus.Active);

        if (hasArtistReservations)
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
                reservationDateTime = AtUtc(tuesday, 12),
                endDateTime = AtUtc(tuesday, 13),
                status = ReservationStatus.Active,
                note = "Sample chair reservation"
            },
            new()
            {
                artistId = artist.ArtistId,
                resourceId = beds[0].resourceId,
                reservationDateTime = AtUtc(tuesday, 12),
                endDateTime = AtUtc(tuesday, 13, 30),
                status = ReservationStatus.Active
            },
            new()
            {
                artistId = artist.ArtistId,
                resourceId = chairs[0].resourceId,
                reservationDateTime = AtUtc(tuesday, 16),
                endDateTime = AtUtc(tuesday, 17),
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


using backend.Models.Appointments;
using backend.Models.Artists;
using backend.Models.Clients;
using backend.Models.Reservations;
using backend.Models.Resources;
using backend.Models.Services;
using Microsoft.EntityFrameworkCore;

namespace backend.Data;

public static class DevelopmentDataSeeder
{
    public const string MariaEmail = "maria@example.com";

    /// <param name="mariaAuthUserId">
    /// Auth0 user id ("sub") of the test login to link to Maria, from the
    /// DevelopmentData:MariaAuthUserId setting. Null leaves her unlinked.
    /// </param>
    public static async Task SeedAsync(
        SalonKDbContext context,
        string? mariaAuthUserId = null)
    {
        await SeedScheduleDataAsync(context);
        await SeedMariaAsync(context, mariaAuthUserId);
        await SeedArtistReservationsAsync(context);
    }

    /// <summary>
    /// Artists, chairs/beds and their reservations for the coming week, so the
    /// client schedule (SLK-39) has something to show. Seeded once.
    /// </summary>
    private static async Task SeedArtistReservationsAsync(
        SalonKDbContext context)
    {
        if (await context.Resources.AnyAsync())
        {
            return;
        }

        // Artists normally come from registration (STM-SLK-12); these two are
        // development-only and already authorized by the owner.
        var jade = new Artist
        {
            Name = "Jade Martin",
            Email = "jade.martin@example.com",
            PhoneNumber = "5145550201",
            IsAuthorized = true
        };

        var lea = new Artist
        {
            Name = "Léa Côté",
            Email = "lea.cote@example.com",
            PhoneNumber = "5145550202",
            IsAuthorized = true
        };

        var chairA = new Resource { Name = "A", Type = ResourceType.Chair };
        var chairB = new Resource { Name = "B", Type = ResourceType.Chair };
        var bedC = new Resource { Name = "C", Type = ResourceType.Bed };

        var timeZone = TimeZoneInfo.FindSystemTimeZoneById("America/Toronto");

        var tuesday = DateOnly.FromDateTime(
            TimeZoneInfo.ConvertTime(DateTimeOffset.UtcNow, timeZone).DateTime);

        while (tuesday.DayOfWeek != DayOfWeek.Tuesday)
        {
            tuesday = tuesday.AddDays(1);
        }

        DateTimeOffset At(DateOnly date, int hour, int minute)
        {
            var local = date.ToDateTime(new TimeOnly(hour, minute));

            return new DateTimeOffset(
                TimeZoneInfo.ConvertTimeToUtc(local, timeZone),
                TimeSpan.Zero);
        }

        context.Artists.AddRange(jade, lea);
        context.Resources.AddRange(chairA, chairB, bedC);
        context.Reservations.AddRange(
            new Reservation
            {
                Artist = jade,
                Resource = chairA,
                ReservationDateTime = At(tuesday, 10, 0),
                EndDateTime = At(tuesday, 16, 0)
            },
            new Reservation
            {
                Artist = lea,
                Resource = bedC,
                ReservationDateTime = At(tuesday.AddDays(1), 12, 0),
                EndDateTime = At(tuesday.AddDays(1), 17, 0)
            },
            new Reservation
            {
                Artist = jade,
                Resource = chairB,
                ReservationDateTime = At(tuesday.AddDays(3), 9, 0),
                EndDateTime = At(tuesday.AddDays(3), 13, 0)
            },
            new Reservation
            {
                Artist = lea,
                Resource = chairA,
                ReservationDateTime = At(tuesday.AddDays(4), 9, 0),
                EndDateTime = At(tuesday.AddDays(4), 12, 0),
                Status = ReservationStatus.Cancelled,
                Notes = "Cancelled: should not appear on the client schedule."
            });

        await context.SaveChangesAsync();
    }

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
            var timeZone = TimeZoneInfo.FindSystemTimeZoneById(
                "America/Toronto");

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

            context.Appointments.AddRange(
                new Appointment
                {
                    Client = maria,
                    Services = new List<Service> { hairstyling },
                    AppointmentStartTime = At(today.AddDays(-7), 15, 0),
                    Duration = hairstyling.Duration.Duration,
                    Status = AppointmentStatus.Paid,
                    TotalPrice = hairstyling.Price.Amount
                },
                new Appointment
                {
                    Client = maria,
                    Services = new List<Service> { manicure },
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
        SalonKDbContext context)
    {
        if (await context.Appointments.AnyAsync())
        {
            return;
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
                Price = new ServicePrice(85.00m)
            },
            new()
            {
                NameFr = "Coiffure",
                NameEn = "Hairstyling",
                Duration = new ServiceDuration(45),
                Price = new ServicePrice(65.00m)
            },
            new()
            {
                NameFr = "Extensions de cils",
                NameEn = "Eyelash Extensions",
                Duration = new ServiceDuration(90),
                Price = new ServicePrice(120.00m)
            },
            new()
            {
                NameFr = "Manucure",
                NameEn = "Manicure",
                Duration = new ServiceDuration(45),
                Price = new ServicePrice(50.00m)
            }
        };

        var timeZone = TimeZoneInfo.FindSystemTimeZoneById(
            "America/Toronto");

        var today = DateOnly.FromDateTime(
            TimeZoneInfo.ConvertTime(
                DateTimeOffset.UtcNow,
                timeZone).DateTime);

        var tuesday = today;

        while (tuesday.DayOfWeek != DayOfWeek.Tuesday)
        {
            tuesday = tuesday.AddDays(1);
        }

        DateTimeOffset At(DateOnly date, int hour, int minute)
        {
            var local = date.ToDateTime(
                new TimeOnly(hour, minute));

            return new DateTimeOffset(
                TimeZoneInfo.ConvertTimeToUtc(local, timeZone),
                TimeSpan.Zero);
        }

        var appointments = new List<Appointment>
        {
            new()
            {
                Client = clients[0],
                Services = new List<Service>
                {
                    services[0]
                },
                AppointmentStartTime = At(tuesday, 9, 0),
                Duration = 60,
                Status = AppointmentStatus.Paid,
                TotalPrice = 85.00m
            },
            new()
            {
                Client = clients[1],
                Services = new List<Service>
                {
                    services[2]
                },
                AppointmentStartTime = At(tuesday, 10, 30),
                Duration = 90,
                Status = AppointmentStatus.Booked,
                TotalPrice = 120.00m
            },
            new()
            {
                Client = clients[2],
                Services = new List<Service>
                {
                    services[3]
                },
                AppointmentStartTime = At(tuesday, 13, 0),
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
                AppointmentStartTime = At(tuesday, 14, 0),
                Duration = 105,
                Status = AppointmentStatus.Paid,
                TotalPrice = 150.00m,
                Notes = "Development appointment with multiple services."
            },
            new()
            {
                Client = clients[0],
                Services = new List<Service>
                {
                    services[1]
                },
                AppointmentStartTime = At(tuesday.AddDays(1), 11, 0),
                Duration = 45,
                Status = AppointmentStatus.Paid,
                TotalPrice = 65.00m
            },
            new()
            {
                Client = clients[1],
                Services = new List<Service>
                {
                    services[3]
                },
                AppointmentStartTime = At(tuesday.AddDays(3), 10, 0),
                Duration = 45,
                Status = AppointmentStatus.Booked,
                TotalPrice = 50.00m
            }
        };

        await context.Clients.AddRangeAsync(clients);
        await context.Services.AddRangeAsync(services);
        await context.Appointments.AddRangeAsync(appointments);

        await context.SaveChangesAsync();
    }
}


using backend.Models.Appointments;
using backend.Models.Clients;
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
                DescriptionFr = "Maquillage complet pour toute occasion (exemple).",
                DescriptionEn = "Full makeup for any occasion (example).",
                Duration = new ServiceDuration(60),
                Price = new ServicePrice(85.00m)
            },
            new()
            {
                NameFr = "Coiffure",
                NameEn = "Hairstyling",
                DescriptionFr = "Mise en plis et coiffure (exemple).",
                DescriptionEn = "Styling and blow-dry (example).",
                Duration = new ServiceDuration(45),
                Price = new ServicePrice(65.00m)
            },
            new()
            {
                NameFr = "Extensions de cils",
                NameEn = "Eyelash Extensions",
                DescriptionFr = "Pose d'extensions de cils classiques (exemple).",
                DescriptionEn = "Classic eyelash extensions (example).",
                Duration = new ServiceDuration(90),
                Price = new ServicePrice(120.00m)
            },
            new()
            {
                NameFr = "Manucure",
                NameEn = "Manicure",
                DescriptionFr = "Soin des ongles et vernis (exemple).",
                DescriptionEn = "Nail care and polish (example).",
                Duration = new ServiceDuration(45),
                Price = new ServicePrice(50.00m)
            },
            // Unavailable service: not listed and cannot be opened (US-12.1).
            new()
            {
                NameFr = "Service retiré",
                NameEn = "Retired service",
                DescriptionFr = "Service qui n'est plus offert (exemple).",
                DescriptionEn = "Service no longer offered (example).",
                Duration = new ServiceDuration(30),
                Price = new ServicePrice(40.00m),
                Active = false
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

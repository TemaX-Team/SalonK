
using backend.Models.Appointments;
using backend.Models.Clients;
using backend.Models.Services;
using Microsoft.EntityFrameworkCore;

namespace backend.Data;

public static class DevelopmentDataSeeder
{
    public static async Task SeedAsync(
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
                DurationMinutes = 60,
                Price = 85.00m
            },
            new()
            {
                NameFr = "Coiffure",
                NameEn = "Hairstyling",
                DurationMinutes = 45,
                Price = 65.00m
            },
            new()
            {
                NameFr = "Extensions de cils",
                NameEn = "Eyelash Extensions",
                DurationMinutes = 90,
                Price = 120.00m
            },
            new()
            {
                NameFr = "Manucure",
                NameEn = "Manicure",
                DurationMinutes = 45,
                Price = 50.00m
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
                StartTime = At(tuesday, 9, 0),
                EndTime = At(tuesday, 10, 0),
                Status = AppointmentStatus.Confirmed,
                TotalPrice = 85.00m
            },
            new()
            {
                Client = clients[1],
                Services = new List<Service>
                {
                    services[2]
                },
                StartTime = At(tuesday, 10, 30),
                EndTime = At(tuesday, 12, 0),
                Status = AppointmentStatus.Pending,
                TotalPrice = 120.00m
            },
            new()
            {
                Client = clients[2],
                Services = new List<Service>
                {
                    services[3]
                },
                StartTime = At(tuesday, 13, 0),
                EndTime = At(tuesday, 13, 45),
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
                StartTime = At(tuesday, 14, 0),
                EndTime = At(tuesday, 15, 45),
                Status = AppointmentStatus.Confirmed,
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
                StartTime = At(tuesday.AddDays(1), 11, 0),
                EndTime = At(tuesday.AddDays(1), 11, 45),
                Status = AppointmentStatus.Confirmed,
                TotalPrice = 65.00m
            },
            new()
            {
                Client = clients[1],
                Services = new List<Service>
                {
                    services[3]
                },
                StartTime = At(tuesday.AddDays(3), 10, 0),
                EndTime = At(tuesday.AddDays(3), 10, 45),
                Status = AppointmentStatus.Pending,
                TotalPrice = 50.00m
            }
        };

        await context.Clients.AddRangeAsync(clients);
        await context.Services.AddRangeAsync(services);
        await context.Appointments.AddRangeAsync(appointments);

        await context.SaveChangesAsync();
    }
}

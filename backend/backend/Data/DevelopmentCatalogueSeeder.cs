using backend.Domain;
using Microsoft.EntityFrameworkCore;

namespace backend.Data;

/// <summary>
/// Placeholder catalogue for Development environments (decision D9). Browsing
/// needs service records, but creating services (US-12.2) is out of scope for
/// US-12.1. These are examples only, not the salon's real services or prices.
/// </summary>
public static class DevelopmentCatalogueSeeder
{
    public static async Task SeedAsync(SalonKDbContext db, CancellationToken cancellationToken = default)
    {
        if (await db.Services.AnyAsync(cancellationToken))
        {
            return;
        }

        db.Services.AddRange(
            Placeholder("Maquillage complet", "Maquillage professionnel pour toute occasion (exemple).", 60, 85.00m, active: true),
            Placeholder("Pose de cils classique", "Extensions de cils posées une à une (exemple).", 120, 150.00m, active: true),
            Placeholder("Rehaussement de cils", "Rehaussement et teinture des cils naturels (exemple).", 60, 90.00m, active: true),
            Placeholder("Service retiré", "Service désactivé, absent du catalogue (exemple).", 30, 40.00m, active: false));

        await db.SaveChangesAsync(cancellationToken);
    }

    private static Service Placeholder(string name, string description, int minutes, decimal price, bool active) =>
        new(default, name, description, new ServiceDuration(minutes), new ServicePrice(price), active);
}

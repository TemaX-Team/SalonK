using backend.Data;
using backend.Models.AppointmentBooking.Services;
using Microsoft.EntityFrameworkCore;

namespace backend.Repositories.AppointmentBooking.Services;

/// <summary>EF Core implementation of the ServiceRepository (Figure 4-4).</summary>
public sealed class ServiceRepository(SalonKDbContext db) : IServiceRepository
{
    public async Task<IReadOnlyList<Service>> GetAllAsync(CancellationToken cancellationToken = default) =>
        await ServicesWithWaivers()
            .OrderBy(s => s.ServiceId)
            .ToListAsync(cancellationToken);

    public Task<Service?> FindByIdAsync(ServiceId serviceId, CancellationToken cancellationToken = default) =>
        ServicesWithWaivers()
            .SingleOrDefaultAsync(s => s.ServiceId == serviceId, cancellationToken);

    /// <remarks>
    /// The required waivers already exist (read without tracking), so they are
    /// attached as unchanged: only the service and its ServiceWaivers links are inserted.
    /// </remarks>
    public async Task<Service> AddAsync(Service service, CancellationToken cancellationToken = default)
    {
        db.Waivers.AttachRange(service.RequiredWaivers);
        db.Services.Add(service);
        await db.SaveChangesAsync(cancellationToken);
        return service;
    }

    private IQueryable<Service> ServicesWithWaivers() =>
        db.Services
            .AsNoTracking()
            .Include(s => s.RequiredWaivers)
            // Only the newest version: a service shows its waivers' current titles.
            .ThenInclude(w => w.Versions.OrderByDescending(v => v.VersionNumber).Take(1));
}

using backend.Data;
using backend.Models.AppointmentBooking.Services;
using Microsoft.EntityFrameworkCore;

namespace backend.Repositories.AppointmentBooking.Services;

/// <summary>EF Core implementation of the ServiceRepository (Figure 4-4).</summary>
public sealed class ServiceRepository(SalonKDbContext db) : IServiceRepository
{
    public async Task<IReadOnlyList<Service>> GetAllAsync(CancellationToken cancellationToken = default) =>
        await db.Services
            .AsNoTracking()
            .OrderBy(s => s.ServiceId)
            .ToListAsync(cancellationToken);

    public Task<Service?> FindByIdAsync(ServiceId serviceId, CancellationToken cancellationToken = default) =>
        db.Services
            .AsNoTracking()
            .SingleOrDefaultAsync(s => s.ServiceId == serviceId, cancellationToken);

    public async Task<Service> AddAsync(Service service, CancellationToken cancellationToken = default)
    {
        db.Services.Add(service);
        await db.SaveChangesAsync(cancellationToken);
        return service;
    }
}

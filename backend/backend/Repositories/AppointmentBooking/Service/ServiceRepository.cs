using AppointmentModel = backend.Models.AppointmentBooking.Appointments.Appointment;
using backend.Data;
using backend.Models.AppointmentBooking.Appointments;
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

    /// <remarks>
    /// The stored service is loaded with tracking and its fields are copied over,
    /// so EF Core updates the row and adds or removes only the ServiceWaivers links
    /// that changed. The waivers are loaded in this context, not attached, because
    /// the ones already required are tracked through the service.
    /// </remarks>
    public async Task<Service?> UpdateAsync(Service service, CancellationToken cancellationToken = default)
    {
        var stored = await db.Services
            .Include(s => s.RequiredWaivers)
            .SingleOrDefaultAsync(s => s.ServiceId == service.ServiceId, cancellationToken);
        if (stored is null)
            return null;

        var waiverIds = service.RequiredWaivers.Select(w => w.WaiverId).ToList();
        var waivers = await db.Waivers
            .Where(w => waiverIds.Contains(w.WaiverId))
            .ToListAsync(cancellationToken);

        stored.NameFr = service.NameFr;
        stored.NameEn = service.NameEn;
        stored.DescriptionFr = service.DescriptionFr;
        stored.DescriptionEn = service.DescriptionEn;
        stored.Duration = service.Duration;
        stored.Price = service.Price;
        stored.Active = service.Active;
        stored.resourceNeeded = service.resourceNeeded.ToList();
        stored.RequiredWaivers.Clear();
        stored.RequiredWaivers.AddRange(waivers);

        await db.SaveChangesAsync(cancellationToken);
        return await FindByIdAsync(service.ServiceId, cancellationToken);
    }

    public async Task<bool> SetActiveAsync(ServiceId serviceId, bool active, CancellationToken cancellationToken = default) =>
        await db.Services
            .Where(s => s.ServiceId == serviceId)
            .ExecuteUpdateAsync(set => set.SetProperty(s => s.Active, active), cancellationToken) > 0;

    /// <remarks>
    /// The end time is worked out from the start and duration in code, so the
    /// database narrows to booked appointments that started at most a day ago
    /// (an appointment fits within one opening day), and the rest are checked here.
    /// </remarks>
    public async Task<IReadOnlyList<AppointmentModel>> GetActiveAppointmentsAsync(
        ServiceId serviceId,
        DateTimeOffset now,
        CancellationToken cancellationToken = default)
    {
        var earliestStart = now.AddDays(-1);
        var candidates = await db.Appointments
            .AsNoTracking()
            .Include(a => a.Client)
            .Include(a => a.Services.OrderBy(s => s.ServiceId))
            // Booked and Paid both mean the client is still coming; same rule as AppointmentRepository.
            .Where(a => a.Status != AppointmentStatus.Cancelled
                        && a.Status != AppointmentStatus.NoShow
                        && a.AppointmentStartTime >= earliestStart
                        && a.Services.Any(s => s.ServiceId == serviceId))
            .OrderBy(a => a.AppointmentStartTime)
            .ToListAsync(cancellationToken);

        return candidates.Where(a => a.AppointmentEndTime > now).ToList();
    }

    private IQueryable<Service> ServicesWithWaivers() =>
        db.Services
            .AsNoTracking()
            .Include(s => s.RequiredWaivers)
            // Only the newest version: a service shows its waivers' current titles.
            .ThenInclude(w => w.Versions.OrderByDescending(v => v.VersionNumber).Take(1));
}

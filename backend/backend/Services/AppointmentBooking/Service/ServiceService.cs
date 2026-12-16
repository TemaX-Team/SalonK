using AppointmentModel = backend.Models.AppointmentBooking.Appointments.Appointment;
using backend.DTOs.AppointmentBooking.Services;
using backend.Models.AppointmentBooking.Services;
using backend.Models.ClientManagement.Waivers;
using backend.Repositories.AppointmentBooking.Services;
using backend.Repositories.ClientManagement.Waivers;

namespace backend.Services.AppointmentBooking.Services;

/// <summary>
/// Business rules for browsing the service catalogue (Figure 4-4: ServiceService).
/// US-12.1: clients see only available services, and an unavailable service
/// cannot be selected (an inactive Service, Figure 5-11, is treated as not found).
/// Add Service: the Owner creates a service, which starts active.
/// Assign waiver to service: the new service can require existing, active waivers.
/// OWN-SLK-75: the Owner edits a service, and deactivates it (never deleted) or
/// reactivates it, after seeing which active appointments use it.
/// </summary>
public sealed class ServiceService(
    IServiceRepository repository,
    IWaiverRepository waiverRepository,
    TimeProvider? timeProvider = null)
{
    private readonly TimeProvider _clock = timeProvider ?? TimeProvider.System;

    public async Task<IReadOnlyList<Service>> GetAvailableServicesAsync(CancellationToken cancellationToken = default)
    {
        var services = await repository.GetAllAsync(cancellationToken);
        return services.Where(service => service.Active).ToList();
    }

    public async Task<Service?> GetServiceDetailsAsync(ServiceId serviceId, CancellationToken cancellationToken = default)
    {
        var service = await repository.FindByIdAsync(serviceId, cancellationToken);
        return service is { Active: true } ? service : null;
    }

    /// <summary>
    /// Creates a service from a request already checked by CreateServiceDTO's rules.
    /// Text is trimmed, a blank description is stored as none, and each needed
    /// resource type and waiver is kept once. Returns null, and saves nothing, when
    /// a chosen waiver does not exist or was retired.
    /// </summary>
    public async Task<Service?> CreateServiceAsync(CreateServiceDTO request, CancellationToken cancellationToken = default)
    {
        var waivers = await FindWaiversAsync(request.WaiverIds, new HashSet<WaiverId>(), cancellationToken);
        if (waivers is null)
            return null;

        return await repository.AddAsync(BuildService(request, waivers), cancellationToken);
    }

    /// <summary>The Owner's list: every service, deactivated ones included.</summary>
    public Task<IReadOnlyList<Service>> GetAllServicesAsync(CancellationToken cancellationToken = default) =>
        repository.GetAllAsync(cancellationToken);

    /// <summary>
    /// OWN-SLK-75 Edit service: replaces every field of a service from a request
    /// already checked by CreateServiceDTO's rules, cleaned up like a new service.
    /// Editing does not change whether the service is active. The chosen waivers
    /// must exist and be active, except one the service already required: a waiver
    /// retired since then stays, so an edit never forces the Owner to drop it.
    /// </summary>
    public async Task<UpdateServiceResult> UpdateServiceAsync(
        ServiceId serviceId,
        CreateServiceDTO request,
        CancellationToken cancellationToken = default)
    {
        var stored = await repository.FindByIdAsync(serviceId, cancellationToken);
        if (stored is null)
            return UpdateServiceResult.NotFound;

        var alreadyRequired = stored.RequiredWaivers.Select(waiver => waiver.WaiverId).ToHashSet();
        var waivers = await FindWaiversAsync(request.WaiverIds, alreadyRequired, cancellationToken);
        if (waivers is null)
            return UpdateServiceResult.UnknownWaiver;

        var edited = BuildService(request, waivers);
        edited.ServiceId = serviceId;
        edited.Active = stored.Active;

        var saved = await repository.UpdateAsync(edited, cancellationToken);
        return saved is null ? UpdateServiceResult.NotFound : UpdateServiceResult.Updated(saved);
    }

    /// <summary>
    /// Deactivate service: clients can no longer see or book it. It is not deleted,
    /// and the appointments that use it are kept as they are. False when unknown.
    /// </summary>
    public Task<bool> DeactivateServiceAsync(ServiceId serviceId, CancellationToken cancellationToken = default) =>
        repository.SetActiveAsync(serviceId, false, cancellationToken);

    /// <summary>Reactivate service: clients can see and book it again. False when unknown.</summary>
    public Task<bool> ReactivateServiceAsync(ServiceId serviceId, CancellationToken cancellationToken = default) =>
        repository.SetActiveAsync(serviceId, true, cancellationToken);

    /// <summary>
    /// The active appointments (not cancelled or no-show, not over yet) that use the service, shown to
    /// the Owner before deactivating it. Null when the service is unknown.
    /// </summary>
    public async Task<IReadOnlyList<AppointmentModel>?> GetActiveAppointmentsAsync(
        ServiceId serviceId,
        CancellationToken cancellationToken = default)
    {
        if (await repository.FindByIdAsync(serviceId, cancellationToken) is null)
            return null;

        return await repository.GetActiveAppointmentsAsync(serviceId, _clock.GetUtcNow(), cancellationToken);
    }

    /// <summary>
    /// The waivers with these ids, each once. Null when one does not exist, or is
    /// retired and not among <paramref name="allowedRetired"/>.
    /// </summary>
    private async Task<IReadOnlyList<Waiver>?> FindWaiversAsync(
        IEnumerable<uint>? ids,
        IReadOnlySet<WaiverId> allowedRetired,
        CancellationToken cancellationToken)
    {
        var waiverIds = (ids ?? []).Distinct().Select(id => new WaiverId(id)).ToList();
        if (waiverIds.Count == 0)
            return [];

        var waivers = await waiverRepository.FindAllByIdAsync(waiverIds, cancellationToken);
        var allValid = waivers.Count == waiverIds.Count
            && waivers.All(waiver => waiver.Active || allowedRetired.Contains(waiver.WaiverId));
        return allValid ? waivers : null;
    }

    /// <summary>A service from the Owner's request: text trimmed, a blank description stored as none.</summary>
    private static Service BuildService(CreateServiceDTO request, IReadOnlyList<Waiver> waivers) => new()
    {
        NameFr = request.NameFr.Trim(),
        NameEn = request.NameEn.Trim(),
        DescriptionFr = BlankToNull(request.DescriptionFr),
        DescriptionEn = BlankToNull(request.DescriptionEn),
        Duration = new ServiceDuration(request.Duration),
        Price = new ServicePrice(request.Price),
        Active = true,
        resourceNeeded = (request.ResourcesNeeded ?? []).Distinct().ToList(),
        RequiredWaivers = waivers.ToList(),
    };

    private static string? BlankToNull(string? text) =>
        string.IsNullOrWhiteSpace(text) ? null : text.Trim();
}

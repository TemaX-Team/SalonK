using backend.DTOs.ClientManagement.Waivers;
using backend.Models.AppointmentBooking.Appointments;
using backend.Models.AppointmentBooking.Services;
using backend.Models.ClientManagement;
using backend.Models.ClientManagement.Waivers;
using backend.Repositories.ClientManagement;
using backend.Repositories.ClientManagement.Waivers;
using backend.Services.AppointmentBooking.Services;

namespace backend.Services.ClientManagement.Waivers;

/// <summary>
/// Business rules for waivers. The Owner's waivers are immutable: adding one saves
/// version 1, and editing one saves its next version. A saved version is never
/// changed or removed, so what a client signed always stays on record.
/// Fill out waiver: a client sees the waivers their services require and signs them.
/// A signed waiver is for one exact template version and belongs to the client, not
/// to an appointment: it is reused for every later booking until the owner saves a
/// new version of that waiver.
/// </summary>
public sealed class WaiverService(
    IWaiverRepository repository,
    ServiceService catalog,
    IClientRepository clients,
    TimeProvider? timeProvider = null)
{
    private readonly TimeProvider _clock = timeProvider ?? TimeProvider.System;

    public Task<IReadOnlyList<Waiver>> GetWaiversAsync(CancellationToken cancellationToken = default) =>
        repository.GetAllAsync(cancellationToken);

    public Task<Waiver?> GetWaiverAsync(WaiverId waiverId, CancellationToken cancellationToken = default) =>
        repository.FindByIdAsync(waiverId, cancellationToken);

    /// <summary>Every version of the waiver, newest first; null when the waiver is unknown.</summary>
    public Task<IReadOnlyList<WaiverVersion>?> GetVersionsAsync(
        WaiverId waiverId,
        CancellationToken cancellationToken = default) =>
        repository.GetVersionsAsync(waiverId, cancellationToken);

    /// <summary>Adds a waiver from a request already checked by CreateWaiverDTO's rules.</summary>
    public Task<Waiver> CreateWaiverAsync(CreateWaiverDTO request, CancellationToken cancellationToken = default)
    {
        var now = _clock.GetUtcNow();
        var waiver = new Waiver
        {
            CreatedAt = now,
            Active = true,
            Versions = [WaiverVersionHelper.NewVersion(default, 1, request, now)],
        };

        return repository.AddAsync(waiver, cancellationToken);
    }

    /// <summary>
    /// Edits a waiver by saving its next version. Earlier versions are left as they
    /// are. Saving the same text as the current version saves nothing, because it
    /// would make clients sign again for no change.
    /// </summary>
    public async Task<WaiverVersionResult> CreateVersionAsync(
        WaiverId waiverId,
        CreateWaiverDTO request,
        CancellationToken cancellationToken = default)
    {
        var waiver = await repository.FindByIdAsync(waiverId, cancellationToken);
        if (waiver is null)
            return new WaiverVersionResult(WaiverVersionOutcome.WaiverNotFound, null);

        var current = waiver.CurrentVersion;
        var next = WaiverVersionHelper.NewVersion(waiverId, current.VersionNumber + 1, request, _clock.GetUtcNow());
        if (WaiverVersionHelper.HasSameText(current, next))
            return new WaiverVersionResult(WaiverVersionOutcome.Unchanged, waiver);

        var saved = await repository.AddVersionAsync(next, cancellationToken);
        if (!waiver.Versions.Contains(saved))
            waiver.Versions.Add(saved);

        return new WaiverVersionResult(WaiverVersionOutcome.Created, waiver);
    }

    // ---- Fill out waiver: the client's signed waivers ----

    /// <summary>
    /// The waivers these services require, each once, with the client's signed waiver
    /// of its current version if they signed it. Only active services can be booked,
    /// so an unknown or inactive one is refused.
    /// </summary>
    public async Task<RequiredWaiversResult> GetRequiredWaiversAsync(
        ClientId clientId,
        IReadOnlyCollection<uint> serviceIds,
        CancellationToken cancellationToken = default)
    {
        if (serviceIds.Count == 0)
            return new RequiredWaiversResult(RequiredWaiversOutcome.ServicesRequired, []);

        var services = new List<Service>();
        foreach (var id in serviceIds.Distinct())
        {
            var service = id == 0 ? null : await catalog.GetServiceDetailsAsync(new ServiceId(id), cancellationToken);
            if (service is null)
                return new RequiredWaiversResult(RequiredWaiversOutcome.ServiceNotFound, []);

            services.Add(service);
        }

        var required = RequiredWaivers(services);
        var signed = await SignedCurrentVersionsAsync(clientId, required, cancellationToken);

        return new RequiredWaiversResult(
            RequiredWaiversOutcome.Found,
            required
                .Select(waiver => new RequiredWaiver(waiver, signed.GetValueOrDefault(waiver.WaiverId)))
                .ToList());
    }

    /// <summary>
    /// The active waivers these services require whose current version the client has
    /// not signed. Booking is refused while this is not empty.
    /// </summary>
    public async Task<IReadOnlyList<Waiver>> GetUnsignedWaiversAsync(
        ClientId clientId,
        IReadOnlyCollection<Service> services,
        CancellationToken cancellationToken = default)
    {
        var required = RequiredWaivers(services);
        var signed = await SignedCurrentVersionsAsync(clientId, required, cancellationToken);

        return required
            .Where(waiver => !signed.ContainsKey(waiver.WaiverId))
            .ToList();
    }

    /// <summary>
    /// Records the client's signed waiver of the waiver's current version
    /// (Client.recordSignedWaiver in the DDD), from a request already checked by
    /// SignWaiverDTO's rules. Signing a version the client already signed keeps the
    /// first signed waiver. A version that is not current is refused: the client must
    /// read the current one.
    /// </summary>
    public async Task<SignWaiverResult> RecordSignedWaiverAsync(
        ClientId clientId,
        SignWaiverDTO request,
        CancellationToken cancellationToken = default)
    {
        var waiver = await repository.FindByIdAsync(new WaiverId(request.WaiverId), cancellationToken);
        if (waiver is not { Active: true })
            return new SignWaiverResult(SignWaiverOutcome.WaiverNotFound, null);

        var current = waiver.CurrentVersion;
        if (current.VersionNumber != request.TemplateVersion)
            return new SignWaiverResult(SignWaiverOutcome.VersionOutdated, null);

        var existing = await repository.FindSignedWaiverAsync(
            clientId, waiver.WaiverId, current.VersionNumber, cancellationToken);
        if (existing is not null)
            return new SignWaiverResult(SignWaiverOutcome.AlreadySigned, existing);

        var saved = await repository.TryAddSignedWaiverAsync(new SignedWaiver
        {
            ClientId = clientId,
            WaiverId = waiver.WaiverId,
            TemplateVersion = current.VersionNumber,
            WaiverVersion = current,
            Signature = new Signature(request.Signature.Trim()),
            Language = request.Language,
            SignedDate = _clock.GetUtcNow(),
        }, cancellationToken);

        // A simultaneous request (a double-click) signed it first: keep that signed waiver.
        if (saved is null)
            return new SignWaiverResult(
                SignWaiverOutcome.AlreadySigned,
                await repository.FindSignedWaiverAsync(
                    clientId, waiver.WaiverId, current.VersionNumber, cancellationToken));

        return new SignWaiverResult(SignWaiverOutcome.Signed, saved);
    }

    /// <summary>
    /// The waivers the client still has to sign for their upcoming appointments
    /// (booked or paid, not started yet), each once, with the start of the first
    /// appointment that needs it, soonest first. The owner can book by phone without
    /// the waivers signed: the client signs these from their profile. A service
    /// deactivated since booking still needs its waivers; a retired waiver does not.
    /// </summary>
    public async Task<IReadOnlyList<PendingWaiver>> GetPendingWaiversAsync(
        ClientId clientId,
        CancellationToken cancellationToken = default)
    {
        var now = _clock.GetUtcNow();
        var upcoming = (await clients.GetAppointmentsForClientAsync(clientId, cancellationToken))
            .Where(appointment =>
                appointment.AppointmentStartTime > now &&
                appointment.Status is AppointmentStatus.Booked or AppointmentStatus.Paid)
            .OrderBy(appointment => appointment.AppointmentStartTime)
            .ToList();

        if (upcoming.Count == 0)
            return [];

        // An appointment's services are stored without their waivers: read them from the catalog.
        var servicesById = (await catalog.GetAllServicesAsync(cancellationToken))
            .ToDictionary(service => service.ServiceId);

        var neededBy = new Dictionary<WaiverId, PendingWaiver>();
        foreach (var appointment in upcoming)
        {
            var services = appointment.Services
                .Select(service => servicesById.GetValueOrDefault(service.ServiceId))
                .OfType<Service>();

            foreach (var waiver in RequiredWaivers(services))
                neededBy.TryAdd(waiver.WaiverId, new PendingWaiver(waiver, appointment.AppointmentStartTime));
        }

        var signed = await SignedCurrentVersionsAsync(
            clientId,
            neededBy.Values.Select(pending => pending.Waiver).ToList(),
            cancellationToken);

        return neededBy.Values
            .Where(pending => !signed.ContainsKey(pending.Waiver.WaiverId))
            .OrderBy(pending => pending.NeededBy)
            .ThenBy(pending => pending.Waiver.WaiverId.Value)
            .ToList();
    }

    /// <summary>Every waiver the client signed, newest first, with the version signed.</summary>
    public Task<IReadOnlyList<SignedWaiver>> GetSignedWaiversAsync(
        ClientId clientId,
        CancellationToken cancellationToken = default) =>
        repository.GetSignedWaiversAsync(clientId, cancellationToken);

    /// <summary>The active waivers the services require, each once, by waiver id.</summary>
    private static List<Waiver> RequiredWaivers(IEnumerable<Service> services) =>
        services
            .SelectMany(service => service.RequiredWaivers)
            .Where(waiver => waiver.Active)
            .DistinctBy(waiver => waiver.WaiverId)
            .OrderBy(waiver => waiver.WaiverId.Value)
            .ToList();

    /// <summary>The client's signed waiver of each waiver's current version, by waiver id.</summary>
    private async Task<Dictionary<WaiverId, SignedWaiver>> SignedCurrentVersionsAsync(
        ClientId clientId,
        List<Waiver> required,
        CancellationToken cancellationToken)
    {
        if (required.Count == 0)
            return [];

        var currentVersions = required.ToDictionary(waiver => waiver.WaiverId, waiver => waiver.CurrentVersion.VersionNumber);
        var found = await repository.GetSignedWaiversForAsync(clientId, currentVersions.Keys, cancellationToken);
        return found
            .Where(signed => currentVersions[signed.WaiverId] == signed.TemplateVersion)
            .ToDictionary(signed => signed.WaiverId);
    }
}

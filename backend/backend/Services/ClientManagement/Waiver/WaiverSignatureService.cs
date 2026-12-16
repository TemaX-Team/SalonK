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
/// Fill out waiver: the waivers a client's services require, signing them, and the
/// signatures kept on the client's profile. A signature is for one exact waiver
/// version and belongs to the client, not to an appointment: it is reused for every
/// later booking until the owner saves a new version of that waiver.
/// </summary>
public sealed class WaiverSignatureService(
    IWaiverSignatureRepository signatures,
    IWaiverRepository waivers,
    ServiceService catalog,
    IClientRepository clients,
    TimeProvider? timeProvider = null)
{
    private readonly TimeProvider _clock = timeProvider ?? TimeProvider.System;

    /// <summary>
    /// The waivers these services require, each once, with the client's signature of
    /// its current version if they signed it. Only active services can be booked,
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
        var signed = await SignaturesOfCurrentVersionsAsync(clientId, required, cancellationToken);

        return new RequiredWaiversResult(
            RequiredWaiversOutcome.Found,
            required
                .Select(waiver => new RequiredWaiver(
                    waiver,
                    signed.GetValueOrDefault(waiver.CurrentVersion.WaiverVersionId)))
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
        var signed = await SignaturesOfCurrentVersionsAsync(clientId, required, cancellationToken);

        return required
            .Where(waiver => !signed.ContainsKey(waiver.CurrentVersion.WaiverVersionId))
            .ToList();
    }

    /// <summary>
    /// Signs the waiver's current version, from a request already checked by
    /// SignWaiverDTO's rules. Signing a version the client already signed keeps the
    /// first signature. A version that is no longer current is refused: the client
    /// must read the new one.
    /// </summary>
    public async Task<SignWaiverResult> SignAsync(
        ClientId clientId,
        SignWaiverDTO request,
        CancellationToken cancellationToken = default)
    {
        var waiver = await waivers.FindByIdAsync(new WaiverId(request.WaiverId), cancellationToken);
        if (waiver is not { Active: true })
            return new SignWaiverResult(SignWaiverOutcome.WaiverNotFound, null);

        var current = waiver.CurrentVersion;
        if (current.WaiverVersionId.Value != request.WaiverVersionId)
            return new SignWaiverResult(SignWaiverOutcome.VersionOutdated, null);

        var existing = await signatures.FindAsync(clientId, current.WaiverVersionId, cancellationToken);
        if (existing is not null)
            return new SignWaiverResult(SignWaiverOutcome.AlreadySigned, existing);

        var saved = await signatures.TryAddAsync(new WaiverSignature
        {
            ClientId = clientId,
            WaiverVersionId = current.WaiverVersionId,
            WaiverVersion = current,
            SignedName = request.SignedName.Trim(),
            Language = request.Language,
            SignedAt = _clock.GetUtcNow(),
        }, cancellationToken);

        // A simultaneous request (a double-click) signed it first: keep that signature.
        if (saved is null)
            return new SignWaiverResult(
                SignWaiverOutcome.AlreadySigned,
                await signatures.FindAsync(clientId, current.WaiverVersionId, cancellationToken));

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

        var signed = await SignaturesOfCurrentVersionsAsync(
            clientId,
            neededBy.Values.Select(pending => pending.Waiver).ToList(),
            cancellationToken);

        return neededBy.Values
            .Where(pending => !signed.ContainsKey(pending.Waiver.CurrentVersion.WaiverVersionId))
            .OrderBy(pending => pending.NeededBy)
            .ThenBy(pending => pending.Waiver.WaiverId.Value)
            .ToList();
    }

    /// <summary>Every waiver the client signed, newest first, with the version signed.</summary>
    public Task<IReadOnlyList<WaiverSignature>> GetSignaturesAsync(
        ClientId clientId,
        CancellationToken cancellationToken = default) =>
        signatures.GetByClientAsync(clientId, cancellationToken);

    /// <summary>The active waivers the services require, each once, by waiver id.</summary>
    private static List<Waiver> RequiredWaivers(IEnumerable<Service> services) =>
        services
            .SelectMany(service => service.RequiredWaivers)
            .Where(waiver => waiver.Active)
            .DistinctBy(waiver => waiver.WaiverId)
            .OrderBy(waiver => waiver.WaiverId.Value)
            .ToList();

    private async Task<Dictionary<WaiverVersionId, WaiverSignature>> SignaturesOfCurrentVersionsAsync(
        ClientId clientId,
        IReadOnlyCollection<Waiver> required,
        CancellationToken cancellationToken)
    {
        if (required.Count == 0)
            return [];

        var currentVersionIds = required.Select(waiver => waiver.CurrentVersion.WaiverVersionId).ToList();
        var found = await signatures.FindForVersionsAsync(clientId, currentVersionIds, cancellationToken);
        return found.ToDictionary(signature => signature.WaiverVersionId);
    }
}

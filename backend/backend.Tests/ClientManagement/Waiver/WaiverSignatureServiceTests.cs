using backend.DTOs.ClientManagement.Waivers;
using backend.Models.AppointmentBooking.Appointments;
using backend.Models.AppointmentBooking.Services;
using backend.Models.ClientManagement;
using backend.Models.ClientManagement.Waivers;
using backend.Services.AppointmentBooking.Services;
using backend.Services.ClientManagement.Waivers;
using backend.Tests.Services;
using backend.Tests.TestDoubles;

namespace backend.Tests.Unit;

/// <summary>
/// Fill out waiver: a client signs the waivers their services require.
/// A signature belongs to the client and to one exact waiver version, so it is
/// kept on their profile and reused for every later appointment. The client signs
/// again only when the owner saves a new version of that waiver.
/// </summary>
public class WaiverSignatureServiceTests
{
    private static readonly ClientId Maria = new(1);
    private static readonly ClientId Lea = new(2);
    private static readonly DateTimeOffset Now = new(2026, 12, 16, 15, 0, 0, TimeSpan.Zero);
    private static readonly DateTimeOffset LastWeek = Now.AddDays(-7);

    // Lashes v1 (id 11) and v2 (id 12): v2 is current. Allergies v1 (id 21).
    private readonly Waiver _lashes = InMemoryWaiverRepository.Waiver(1, "Cils", versions: 2);
    private readonly Waiver _allergies = InMemoryWaiverRepository.Waiver(2, "Allergies");
    private readonly Waiver _retired = InMemoryWaiverRepository.Waiver(3, "Ancienne", active: false);

    private readonly TestServiceRepository _services = new();
    private readonly TestClientRepository _clients = new();
    private readonly InMemoryWaiverSignatureRepository _signatures;
    private readonly WaiverSignatureService _sut;

    public WaiverSignatureServiceTests() : this(new InMemoryWaiverSignatureRepository())
    {
    }

    private WaiverSignatureServiceTests(InMemoryWaiverSignatureRepository signatures)
    {
        _signatures = signatures;
        var waivers = new InMemoryWaiverRepository(_lashes, _allergies, _retired);

        _services.Services.AddRange(
        [
            MakeService(1, "Extensions de cils", _lashes, _allergies),
            MakeService(2, "Rehaussement de cils", _lashes),
            MakeService(3, "Manucure"),
            MakeService(4, "Teinture", _retired),
            MakeService(5, "Inactif", _allergies, active: false),
        ]);

        _sut = new WaiverSignatureService(
            _signatures,
            waivers,
            new ServiceService(_services, waivers),
            _clients,
            new FixedTimeProvider(Now));
    }

    private static Service MakeService(uint id, string name, params Waiver[] waivers) =>
        MakeService(id, name, waivers, active: true);

    private static Service MakeService(uint id, string name, Waiver waiver, bool active) =>
        MakeService(id, name, [waiver], active);

    private static Service MakeService(uint id, string name, Waiver[] waivers, bool active) => new()
    {
        ServiceId = new ServiceId(id),
        NameFr = name,
        NameEn = name + " (EN)",
        Duration = new ServiceDuration(60),
        Price = new ServicePrice(50m),
        Active = active,
        RequiredWaivers = waivers.ToList(),
    };

    private static WaiverVersion Version(Waiver waiver, int number) =>
        waiver.Versions.Single(v => v.VersionNumber == number);

    private void Signed(ClientId client, Waiver waiver, int version, DateTimeOffset at)
    {
        _signatures.TryAddAsync(InMemoryWaiverSignatureRepository.Signature(client, Version(waiver, version), at)).Wait();
        _signatures.Added.Clear();
    }

    private static SignWaiverDTO Request(Waiver waiver, int version, string name = "  Maria Garcia ", string language = "fr") => new()
    {
        WaiverId = waiver.WaiverId.Value,
        WaiverVersionId = Version(waiver, version).WaiverVersionId.Value,
        SignedName = name,
        Agreed = true,
        Language = language,
    };

    // ---- Which waivers the selected services require ----

    [Fact]
    public async Task Required_ListsTheCurrentVersionOfEachWaiverTheServicesNeed_OnceEach()
    {
        // Both lash services need the lash waiver: it is listed once.
        var result = await _sut.GetRequiredWaiversAsync(Maria, [1, 2]);

        Assert.Equal(RequiredWaiversOutcome.Found, result.Outcome);
        Assert.Equal([1u, 2u], result.Waivers.Select(w => w.Waiver.WaiverId.Value));
        Assert.Equal(2, result.Waivers[0].Waiver.CurrentVersion.VersionNumber);
        Assert.All(result.Waivers, w => Assert.False(w.Signed));
        Assert.All(result.Waivers, w => Assert.Null(w.Signature));
    }

    [Fact]
    public async Task Required_ForServicesWithoutWaivers_IsEmpty()
    {
        var result = await _sut.GetRequiredWaiversAsync(Maria, [3]);

        Assert.Equal(RequiredWaiversOutcome.Found, result.Outcome);
        Assert.Empty(result.Waivers);
    }

    // A retired waiver can no longer be required by a service.
    [Fact]
    public async Task Required_LeavesOutRetiredWaivers()
    {
        var result = await _sut.GetRequiredWaiversAsync(Maria, [4]);

        Assert.Empty(result.Waivers);
    }

    [Fact]
    public async Task Required_WhenTheCurrentVersionIsAlreadySigned_IsMarkedSignedWithTheSignature()
    {
        Signed(Maria, _lashes, 2, LastWeek);

        var result = await _sut.GetRequiredWaiversAsync(Maria, [1]);

        var lashes = result.Waivers.Single(w => w.Waiver.WaiverId == _lashes.WaiverId);
        Assert.True(lashes.Signed);
        Assert.Equal(LastWeek, lashes.Signature!.SignedAt);
        Assert.False(result.Waivers.Single(w => w.Waiver.WaiverId == _allergies.WaiverId).Signed);
    }

    // The owner saved version 2 after Maria signed version 1: she signs again.
    [Fact]
    public async Task Required_WhenOnlyAnOlderVersionIsSigned_IsNotSigned()
    {
        Signed(Maria, _lashes, 1, LastWeek);

        var result = await _sut.GetRequiredWaiversAsync(Maria, [2]);

        var lashes = Assert.Single(result.Waivers);
        Assert.False(lashes.Signed);
        Assert.Null(lashes.Signature);
    }

    [Fact]
    public async Task Required_OnlyCountsTheClientsOwnSignatures()
    {
        Signed(Lea, _lashes, 2, LastWeek);

        var result = await _sut.GetRequiredWaiversAsync(Maria, [2]);

        Assert.False(Assert.Single(result.Waivers).Signed);
    }

    [Fact]
    public async Task Required_WithNoServices_IsRefused()
    {
        var result = await _sut.GetRequiredWaiversAsync(Maria, []);

        Assert.Equal(RequiredWaiversOutcome.ServicesRequired, result.Outcome);
        Assert.Empty(result.Waivers);
    }

    [Theory]
    [InlineData(99u)]
    [InlineData(5u)] // inactive: clients cannot book it
    public async Task Required_WithAnUnknownOrInactiveService_IsRefused(uint serviceId)
    {
        var result = await _sut.GetRequiredWaiversAsync(Maria, [1, serviceId]);

        Assert.Equal(RequiredWaiversOutcome.ServiceNotFound, result.Outcome);
        Assert.Empty(result.Waivers);
    }

    // ---- Booking: which required waivers are still unsigned ----

    [Fact]
    public async Task Unsigned_ListsOnlyTheWaiversWhoseCurrentVersionIsNotSigned()
    {
        Signed(Maria, _allergies, 1, LastWeek);
        Signed(Maria, _lashes, 1, LastWeek);

        var unsigned = await _sut.GetUnsignedWaiversAsync(Maria, _services.Services.Take(2).ToList());

        Assert.Equal([_lashes.WaiverId], unsigned.Select(w => w.WaiverId));
    }

    [Fact]
    public async Task Unsigned_WhenEveryCurrentVersionIsSigned_IsEmpty()
    {
        Signed(Maria, _allergies, 1, LastWeek);
        Signed(Maria, _lashes, 2, LastWeek);

        var unsigned = await _sut.GetUnsignedWaiversAsync(Maria, _services.Services.Take(2).ToList());

        Assert.Empty(unsigned);
    }

    [Fact]
    public async Task Unsigned_IgnoresRetiredWaivers()
    {
        var unsigned = await _sut.GetUnsignedWaiversAsync(Maria, [_services.Services[3]]);

        Assert.Empty(unsigned);
    }

    // ---- Signing ----

    [Fact]
    public async Task Sign_SavesTheSignatureForTheCurrentVersion_WithTrimmedNameLanguageAndTime()
    {
        var result = await _sut.SignAsync(Maria, Request(_lashes, 2, language: "en"));

        Assert.Equal(SignWaiverOutcome.Signed, result.Outcome);
        var saved = Assert.Single(_signatures.Added);
        Assert.Same(saved, result.Signature);
        Assert.NotEqual(0u, saved.WaiverSignatureId.Value);
        Assert.Equal(Maria, saved.ClientId);
        Assert.Equal(Version(_lashes, 2).WaiverVersionId, saved.WaiverVersionId);
        Assert.Equal(2, saved.WaiverVersion.VersionNumber);
        Assert.Equal("Maria Garcia", saved.SignedName);
        Assert.Equal("en", saved.Language);
        Assert.Equal(Now, saved.SignedAt);
    }

    [Fact]
    public async Task Sign_ThenRequired_ShowsTheWaiverAsSigned()
    {
        await _sut.SignAsync(Maria, Request(_lashes, 2));

        var result = await _sut.GetRequiredWaiversAsync(Maria, [2]);

        Assert.True(Assert.Single(result.Waivers).Signed);
    }

    // Signing twice (a double click, two tabs) keeps the first signature.
    // A double-click: a second request finds no signature, then the first one saves
    // just before it. The second keeps the first signature instead of failing.
    [Fact]
    public async Task Sign_WhenASimultaneousRequestSignsFirst_KeepsThatSignature()
    {
        Signed(Maria, _lashes, 2, LastWeek);
        _signatures.MissesTheNextFind = true;

        var result = await _sut.SignAsync(Maria, Request(_lashes, 2, name: "Autre nom"));

        Assert.Equal(SignWaiverOutcome.AlreadySigned, result.Outcome);
        Assert.Equal(LastWeek, result.Signature!.SignedAt);
        Assert.Equal("Maria Garcia", result.Signature.SignedName);
        Assert.Empty(_signatures.Added);
    }

    [Fact]
    public async Task Sign_WhenThisVersionIsAlreadySigned_KeepsTheFirstSignatureAndSavesNothing()
    {
        Signed(Maria, _lashes, 2, LastWeek);

        var result = await _sut.SignAsync(Maria, Request(_lashes, 2, name: "Autre nom"));

        Assert.Equal(SignWaiverOutcome.AlreadySigned, result.Outcome);
        Assert.Equal(LastWeek, result.Signature!.SignedAt);
        Assert.Equal("Maria Garcia", result.Signature.SignedName);
        Assert.Empty(_signatures.Added);
    }

    // The owner saved a new version while the client was reading: they must read it.
    [Fact]
    public async Task Sign_AnOlderVersion_IsRefusedAsOutdated()
    {
        var result = await _sut.SignAsync(Maria, Request(_lashes, 1));

        Assert.Equal(SignWaiverOutcome.VersionOutdated, result.Outcome);
        Assert.Null(result.Signature);
        Assert.Empty(_signatures.Added);
    }

    [Fact]
    public async Task Sign_AVersionOfAnotherWaiver_IsRefusedAsOutdated()
    {
        var request = Request(_lashes, 2);
        request.WaiverVersionId = Version(_allergies, 1).WaiverVersionId.Value;

        var result = await _sut.SignAsync(Maria, request);

        Assert.Equal(SignWaiverOutcome.VersionOutdated, result.Outcome);
        Assert.Empty(_signatures.Added);
    }

    [Fact]
    public async Task Sign_AnUnknownWaiver_IsRefused()
    {
        var request = Request(_lashes, 2);
        request.WaiverId = 99;

        var result = await _sut.SignAsync(Maria, request);

        Assert.Equal(SignWaiverOutcome.WaiverNotFound, result.Outcome);
        Assert.Empty(_signatures.Added);
    }

    [Fact]
    public async Task Sign_ARetiredWaiver_IsRefused()
    {
        var result = await _sut.SignAsync(Maria, Request(_retired, 1));

        Assert.Equal(SignWaiverOutcome.WaiverNotFound, result.Outcome);
        Assert.Empty(_signatures.Added);
    }

    // ---- The client's profile: every waiver they signed ----

    [Fact]
    public async Task Signatures_ListsEverySignatureOfTheClient_NewestFirst_WithTheVersionTheySigned()
    {
        Signed(Maria, _lashes, 1, LastWeek.AddDays(-30));
        Signed(Maria, _lashes, 2, LastWeek);
        Signed(Maria, _allergies, 1, LastWeek.AddDays(-10));
        Signed(Lea, _allergies, 1, LastWeek);

        var signatures = await _sut.GetSignaturesAsync(Maria);

        Assert.Equal(
            [(1u, 2), (2u, 1), (1u, 1)],
            signatures.Select(s => (s.WaiverVersion.WaiverId.Value, s.WaiverVersion.VersionNumber)));
        Assert.All(signatures, s => Assert.Equal(Maria, s.ClientId));
        Assert.Equal("Cils v1", signatures[2].WaiverVersion.BodyFr);
    }

    [Fact]
    public async Task Signatures_ForAClientWhoSignedNothing_IsEmpty()
    {
        Assert.Empty(await _sut.GetSignaturesAsync(Lea));
    }
    // ---- The client's profile: waivers still to sign for upcoming appointments ----
    // The owner can book by phone; the client then signs from their profile.

    private void AddAppointment(ClientId client, DateTimeOffset start, AppointmentStatus status, params uint[] serviceIds) =>
        _clients.Appointments.Add(new Appointment
        {
            ClientId = client,
            AppointmentStartTime = start,
            Duration = 60,
            Status = status,
            Services = _services.Services.Where(s => serviceIds.Contains(s.ServiceId.Value)).ToList(),
        });

    [Fact]
    public async Task Pending_ListsTheUnsignedWaiversOfUpcomingAppointments_WithTheFirstAppointmentNeedingEach()
    {
        AddAppointment(Maria, Now.AddDays(10), AppointmentStatus.Booked, 2);
        AddAppointment(Maria, Now.AddDays(1), AppointmentStatus.Paid, 1);

        var pending = await _sut.GetPendingWaiversAsync(Maria);

        Assert.Equal([1u, 2u], pending.Select(p => p.Waiver.WaiverId.Value));
        Assert.All(pending, p => Assert.Equal(Now.AddDays(1), p.NeededBy));
        Assert.Equal(2, pending[0].Waiver.CurrentVersion.VersionNumber);
    }

    [Fact]
    public async Task Pending_OrdersTheWaiversByWhenTheyAreNeeded()
    {
        AddAppointment(Maria, Now.AddDays(10), AppointmentStatus.Booked, 1);
        AddAppointment(Maria, Now.AddDays(2), AppointmentStatus.Booked, 2);

        var pending = await _sut.GetPendingWaiversAsync(Maria);

        Assert.Equal(
            [(1u, Now.AddDays(2)), (2u, Now.AddDays(10))],
            pending.Select(p => (p.Waiver.WaiverId.Value, p.NeededBy)));
    }

    [Fact]
    public async Task Pending_LeavesOutWaiversWhoseCurrentVersionIsSigned()
    {
        Signed(Maria, _allergies, 1, LastWeek);
        AddAppointment(Maria, Now.AddDays(1), AppointmentStatus.Booked, 1);

        var pending = await _sut.GetPendingWaiversAsync(Maria);

        Assert.Equal([_lashes.WaiverId], pending.Select(p => p.Waiver.WaiverId));
    }

    // The owner saved version 2 after Maria signed version 1: she signs again.
    [Fact]
    public async Task Pending_IncludesAWaiverWhenOnlyAnOlderVersionIsSigned()
    {
        Signed(Maria, _lashes, 1, LastWeek);
        AddAppointment(Maria, Now.AddDays(1), AppointmentStatus.Booked, 2);

        var pending = await _sut.GetPendingWaiversAsync(Maria);

        Assert.Equal([_lashes.WaiverId], pending.Select(p => p.Waiver.WaiverId));
    }

    [Theory]
    [InlineData(AppointmentStatus.Cancelled)]
    [InlineData(AppointmentStatus.NoShow)]
    public async Task Pending_IgnoresCancelledAndNoShowAppointments(AppointmentStatus status)
    {
        AddAppointment(Maria, Now.AddDays(1), status, 1);

        Assert.Empty(await _sut.GetPendingWaiversAsync(Maria));
    }

    [Fact]
    public async Task Pending_IgnoresAppointmentsThatAlreadyStarted()
    {
        AddAppointment(Maria, Now.AddDays(-1), AppointmentStatus.Booked, 1);
        AddAppointment(Maria, Now, AppointmentStatus.Booked, 2);

        Assert.Empty(await _sut.GetPendingWaiversAsync(Maria));
    }

    [Fact]
    public async Task Pending_IgnoresRetiredWaiversAndServicesWithoutWaivers()
    {
        AddAppointment(Maria, Now.AddDays(1), AppointmentStatus.Booked, 3, 4);

        Assert.Empty(await _sut.GetPendingWaiversAsync(Maria));
    }

    // Deactivating a service does not cancel its appointments: the waiver is still needed.
    [Fact]
    public async Task Pending_IncludesTheWaiversOfAServiceDeactivatedSinceBooking()
    {
        AddAppointment(Maria, Now.AddDays(1), AppointmentStatus.Booked, 5);

        var pending = await _sut.GetPendingWaiversAsync(Maria);

        Assert.Equal([_allergies.WaiverId], pending.Select(p => p.Waiver.WaiverId));
    }

    [Fact]
    public async Task Pending_OnlyLooksAtTheClientsOwnAppointments()
    {
        AddAppointment(Lea, Now.AddDays(1), AppointmentStatus.Booked, 1);

        Assert.Empty(await _sut.GetPendingWaiversAsync(Maria));
    }

    [Fact]
    public async Task Pending_WithoutUpcomingAppointments_IsEmpty()
    {
        Assert.Empty(await _sut.GetPendingWaiversAsync(Maria));
    }
}

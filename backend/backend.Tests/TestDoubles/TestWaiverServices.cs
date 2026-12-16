using backend.Repositories.ClientManagement;
using backend.Repositories.ClientManagement.Waivers;
using backend.Services.AppointmentBooking.Services;
using backend.Services.ClientManagement.Waivers;

namespace backend.Tests.TestDoubles;

/// <summary>
/// Builds a WaiverService for unit tests. Its signed-waiver rules need the service
/// catalogue and the client's appointments: tests that only cover the Owner's
/// waivers get empty ones.
/// </summary>
public static class TestWaiverServices
{
    public static WaiverService Create(
        IWaiverRepository waivers,
        TestServiceRepository? services = null,
        IClientRepository? clients = null,
        TimeProvider? clock = null) =>
        new(
            waivers,
            new ServiceService(services ?? new TestServiceRepository(), waivers),
            clients ?? new TestClientRepository(),
            clock);
}

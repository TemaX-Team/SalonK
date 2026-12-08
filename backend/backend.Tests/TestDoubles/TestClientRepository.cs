using backend.Models.Appointments;
using backend.Models.Clients;
using backend.Repositories.Clients;

namespace backend.Tests.TestDoubles;

public class TestClientRepository : IClientRepository
{
    public List<Client> Clients { get; } = new();

    public List<Appointment> Appointments { get; } = new();

    public Task<Client?> GetByAuthUserIdAsync(
        string authUserId,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        return Task.FromResult(
            Clients.FirstOrDefault(
                c => c.AuthUserId == authUserId));
    }

    public Task CreateAsync(
        Client client,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        Clients.Add(client);

        return Task.CompletedTask;
    }

    public Task<Client?> GetByIdAsync(
        ClientId clientId,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        return Task.FromResult(
            Clients.FirstOrDefault(c => c.ClientId == clientId));
    }

    public Task<IReadOnlyList<Appointment>> GetAppointmentsForClientAsync(
        ClientId clientId,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        IReadOnlyList<Appointment> result = Appointments
            .Where(a => a.ClientId == clientId)
            .OrderBy(a => a.AppointmentStartTime)
            .ToList();

        return Task.FromResult(result);
    }
}

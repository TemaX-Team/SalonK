using backend.Models.Appointments;
using backend.Models.Clients;

namespace backend.Repositories.Clients;

public interface IClientRepository
{
    // Registration (STM-SLK-12)

    Task<Client?> GetByAuthUserIdAsync(
        string authUserId,
        CancellationToken cancellationToken = default);

    Task CreateAsync(
        Client client,
        CancellationToken cancellationToken = default);

    // Client privileges (STM-SLK-65)

    Task<Client?> GetByIdAsync(
        ClientId clientId,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<Appointment>> GetAppointmentsForClientAsync(
        ClientId clientId,
        CancellationToken cancellationToken = default);
}

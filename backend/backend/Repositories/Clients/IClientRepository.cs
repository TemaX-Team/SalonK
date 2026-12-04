using backend.Models.Appointments;
using backend.Models.Clients;

namespace backend.Repositories.Clients;

public interface IClientRepository
{
    Task<Client?> GetByAuthUserIdAsync(
        string authUserId,
        CancellationToken cancellationToken = default);

    Task<Client?> GetByIdAsync(
        ClientId clientId,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<Appointment>> GetAppointmentsForClientAsync(
        ClientId clientId,
        CancellationToken cancellationToken = default);
}

using backend.Models.AppointmentBooking.Appointments;
using backend.Models.ClientManagement;

namespace backend.Repositories.ClientManagement;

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

    // Browse client profiles (OWN-SLK-45)

    Task<IReadOnlyList<Client>> SearchAsync(
        string? searchTerm,
        CancellationToken cancellationToken = default);

    Task UpdateAsync(
        Client client,
        CancellationToken cancellationToken = default);
}
using backend.Data;
using backend.Models.AppointmentBooking.Appointments;
using backend.Models.ClientManagement;
using Microsoft.EntityFrameworkCore;

namespace backend.Repositories.ClientManagement;

public class ClientRepository : IClientRepository
{
    private readonly SalonKDbContext _context;

    public ClientRepository(SalonKDbContext context)
    {
        _context = context;
    }

    public Task<Client?> GetByAuthUserIdAsync(
        string authUserId,
        CancellationToken cancellationToken = default)
    {
        return _context.Clients
            .FirstOrDefaultAsync(
                c => c.AuthUserId == authUserId,
                cancellationToken);
    }

    public async Task CreateAsync(
        Client client,
        CancellationToken cancellationToken = default)
    {
        _context.Clients.Add(client);

        await _context.SaveChangesAsync(cancellationToken);
    }

    public Task<Client?> GetByIdAsync(
        ClientId clientId,
        CancellationToken cancellationToken = default)
    {
        return _context.Clients
            .FirstOrDefaultAsync(
                c => c.ClientId == clientId,
                cancellationToken);
    }

    public async Task<IReadOnlyList<Appointment>> GetAppointmentsForClientAsync(
        ClientId clientId,
        CancellationToken cancellationToken = default)
    {
        return await _context.Appointments
            .AsNoTracking()
            .Include(a => a.Services)
            .Where(a => a.ClientId == clientId)
            .OrderBy(a => a.AppointmentStartTime)
            .ToListAsync(cancellationToken);
    }
}

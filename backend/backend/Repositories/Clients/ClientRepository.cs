using backend.Data;
using backend.Models.Appointments;
using backend.Models.Clients;
using Microsoft.EntityFrameworkCore;

namespace backend.Repositories.Clients;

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

    public Task<Client?> GetByIdAsync(ClientId clientId)
    {
        return _context.Clients
            .FirstOrDefaultAsync(c => c.ClientId == clientId);
    }

    public async Task<IReadOnlyList<Appointment>> GetAppointmentsForClientAsync(
        ClientId clientId)
    {
        return await _context.Appointments
            .AsNoTracking()
            .Include(a => a.Services)
            .Where(a => a.ClientId == clientId)
            .OrderBy(a => a.AppointmentStartTime)
            .ToListAsync();
    }
}

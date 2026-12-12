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

    // OWN-SLK-45

    public async Task<IReadOnlyList<Client>> SearchAsync(
        string? searchTerm,
        CancellationToken cancellationToken = default)
    {
        var query = _context.Clients.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(searchTerm))
        {
            var term = searchTerm.Trim().ToLowerInvariant();

            query = query.Where(c =>
                c.FullName.ToLower().Contains(term) ||
                (c.Email != null &&
                 c.Email.ToLower().Contains(term)) ||
                c.PhoneNumber.Contains(term));
        }

        return await query
            .OrderBy(c => c.FullName)
            .ToListAsync(cancellationToken);
    }

    public async Task UpdateAsync(
        Client client,
        CancellationToken cancellationToken = default)
    {
        await _context.SaveChangesAsync(cancellationToken);
    }
}
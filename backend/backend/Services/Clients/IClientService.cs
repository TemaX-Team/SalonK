namespace backend.Services.Clients;

public interface IClientService
{
    Task<bool> ExistsAsync(
        string authUserId,
        CancellationToken cancellationToken = default);

    Task CreateClientAsync(
        string authUserId,
        string fullName,
        string? email,
        string phoneNumber,
        CancellationToken cancellationToken = default);
}
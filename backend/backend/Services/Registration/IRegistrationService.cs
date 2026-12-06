using backend.DTOs.Registration;

namespace backend.Services.Registration;

public interface IRegistrationService
{
    Task RegisterAsync(
        string authUserId,
        string accountType,
        RegistrationRequestDTO request,
        CancellationToken cancellationToken = default);
}
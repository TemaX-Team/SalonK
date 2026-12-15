using backend.DTOs.ClientManagement;

namespace backend.Services.ClientManagement;

public interface IClientReportService
{
    Task<ClientReportDTO?> CreateReportAsync(
        string clientId,
        CreateClientReportDTO request,
        CancellationToken cancellationToken = default);

    Task<ClientReportsDTO?> GetReportsAsync(
        string clientId,
        CancellationToken cancellationToken = default);
}
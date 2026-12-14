using System.ComponentModel.DataAnnotations;
using backend.DTOs.ClientManagement;
using backend.Mappers;
using backend.Models.ClientManagement;
using backend.Repositories.ClientManagement;

namespace backend.Services.ClientManagement;

public class ClientReportService : IClientReportService
{
    private readonly IClientRepository _clientRepository;
    private readonly IClientReportRepository _reportRepository;

    public ClientReportService(
        IClientRepository clientRepository,
        IClientReportRepository reportRepository)
    {
        _clientRepository = clientRepository;
        _reportRepository = reportRepository;
    }

    public async Task<ClientReportDTO?> CreateReportAsync(
        string clientId,
        CreateClientReportDTO request,
        CancellationToken cancellationToken = default)
    {
        Validator.ValidateObject(
            request,
            new ValidationContext(request),
            validateAllProperties: true);

        if (!ClientMapper.TryParseClientId(clientId, out var id))
        {
            return null;
        }

        var client = await _clientRepository.GetByIdAsync(
            id,
            cancellationToken);

        if (client is null)
        {
            return null;
        }

        var report = new ClientReport
        {
            ClientId = id,
            Reason = request.Reason!.Value,
            Notes = string.IsNullOrWhiteSpace(request.Notes)
                ? null
                : request.Notes.Trim(),
            CreatedAt = DateTime.UtcNow
        };

        await _reportRepository.CreateAsync(
            report,
            cancellationToken);

        return ClientReportMapper.ToDTO(report);
    }

    public async Task<ClientReportsDTO?> GetReportsAsync(
        string clientId,
        CancellationToken cancellationToken = default)
    {
        if (!ClientMapper.TryParseClientId(clientId, out var id))
        {
            return null;
        }

        var client = await _clientRepository.GetByIdAsync(
            id,
            cancellationToken);

        if (client is null)
        {
            return null;
        }

        var reports = await _reportRepository.GetByClientIdAsync(
            id,
            cancellationToken);

        return new ClientReportsDTO
        {
            ClientId = id.Value.ToString(),
            TotalReports = reports.Count,
            Reports = reports
                .Select(ClientReportMapper.ToDTO)
                .ToList()
        };
    }
}
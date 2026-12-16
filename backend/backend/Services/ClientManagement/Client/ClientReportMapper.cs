using backend.DTOs.ClientManagement;
using backend.Models.ClientManagement;

namespace backend.Services.ClientManagement;

public static class ClientReportMapper
{
    public static ClientReportDTO ToDTO(ClientReport report)
    {
        return new ClientReportDTO
        {
            ClientReportId = report.ClientReportId.Value.ToString(),
            Reason = report.Reason.ToString(),
            Notes = report.Notes,
            CreatedAt = report.CreatedAt
        };
    }
}
namespace backend.DTOs.ClientManagement;

public class ClientReportsDTO
{
    public string ClientId { get; set; } = string.Empty;

    public int TotalReports { get; set; }

    public IReadOnlyList<ClientReportDTO> Reports { get; set; }
        = new List<ClientReportDTO>();
}
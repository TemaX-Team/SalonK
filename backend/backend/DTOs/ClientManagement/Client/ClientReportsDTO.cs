namespace backend.DTOs.ClientManagement;

public class ClientReportsDTO
{
    public string ClientId { get; set; } = string.Empty;

    public int TotalReports { get; set; }

    public IReadOnlyList<ClientReportDTO> Reports { get; set; }
        = Array.Empty<ClientReportDTO>();

    public bool IsFlagged { get; set; }

    public int FlagThreshold { get; set; }
}
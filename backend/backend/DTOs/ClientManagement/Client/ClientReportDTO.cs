namespace backend.DTOs.ClientManagement;

public class ClientReportDTO
{
    public string ClientReportId { get; set; } = string.Empty;

    public string Reason { get; set; } = string.Empty;

    public string? Notes { get; set; }

    public DateTime CreatedAt { get; set; }
}
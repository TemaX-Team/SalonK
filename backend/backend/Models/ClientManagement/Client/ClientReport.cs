namespace backend.Models.ClientManagement;

public class ClientReport
{
    public ClientReportId ClientReportId { get; set; }

    public ClientId ClientId { get; set; }

    public Client Client { get; set; } = null!;

    public ClientReportReason Reason { get; set; }

    public string? Notes { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
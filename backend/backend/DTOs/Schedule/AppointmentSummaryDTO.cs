
namespace backend.DTOs.Schedule;

public class AppointmentSummaryDTO
{
    public string AppointmentId { get; set; } = string.Empty;

    public string ClientName { get; set; } = string.Empty;

    public string ClientEmail { get; set; } = string.Empty;

    public List<string> ServiceNames { get; set; } = new();

    public List<string> ServiceNamesFr { get; set; } = new();

    public List<string> ServiceNamesEn { get; set; } = new();

    public DateTimeOffset StartTime { get; set; }

    public DateTimeOffset EndTime { get; set; }

    public string Status { get; set; } = string.Empty;
}

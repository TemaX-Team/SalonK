namespace backend.DTOs.ClientManagement;

public class ClientProfileDTO
{
    public string ClientId { get; set; } = string.Empty;

    public string FullName { get; set; } = string.Empty;

    public string? Email { get; set; }

    public string PhoneNumber { get; set; } = string.Empty;

    public string Status { get; set; } = string.Empty;

    public bool CanBookRecurring { get; set; }

    public string NotificationPreference { get; set; } = string.Empty;
}

namespace backend.DTOs.ClientManagement;

public class OwnerClientSummaryDTO
{
    public string ClientId { get; set; } = string.Empty;

    public string FullName { get; set; } = string.Empty;

    public string? Email { get; set; }

    public string PhoneNumber { get; set; } = string.Empty;

    public bool IsFlagged { get; set; }
}
namespace backend.Models.ClientManagement;

public class Client
{
    public ClientId ClientId { get; set; }

    public string FullName { get; set; } = string.Empty;

    public string? Email { get; set; }

    public string PhoneNumber { get; set; } = string.Empty;

    public string? Notes { get; set; }

    /// <summary>
    /// The signed-in user's id ("sub" claim) that owns this client profile.
    /// Null until the client has an account.
    /// </summary>
    public string? AuthUserId { get; set; }

    public ClientStatus Status { get; set; } = ClientStatus.Active;

    /// <summary>
    /// Whether the owner allows this client to create recurring appointments.
    /// </summary>
    public bool CanBookRecurring { get; set; }

    public NotificationPreference NotificationPreference { get; set; }
        = NotificationPreference.Email;
}
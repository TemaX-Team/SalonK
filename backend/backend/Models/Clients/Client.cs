namespace backend.Models.Clients;

public class Client
{
    public ClientId ClientId { get; set; }

    public string FullName { get; set; } = string.Empty;

    public string? Email { get; set; }

    public string PhoneNumber { get; set; } = string.Empty;

    public string? AuthUserId { get; set; }
}

namespace backend.Models.Clients;

public class Client
{
    public Guid ClientId { get; set; } = Guid.NewGuid();

    public string FullName { get; set; } = string.Empty;

    public string? Email { get; set; }

    public string PhoneNumber { get; set; } = string.Empty;
}

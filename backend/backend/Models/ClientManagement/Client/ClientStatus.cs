namespace backend.Models.ClientManagement;

/// <summary>The client's account state (DDD: Client Management &amp; Consent).</summary>
public enum ClientStatus
{
    Active,
    Inactive,
    Flagged,
    Banned
}

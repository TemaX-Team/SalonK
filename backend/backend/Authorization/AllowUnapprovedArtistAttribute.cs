namespace backend.Authorization;

/// <summary>
/// SLK-64 Authorize artist: lets an Artist whose account the owner has not approved
/// yet reach this endpoint. Only for what a pending artist needs: registering and
/// checking their own status (GET /artists/me).
/// </summary>
[AttributeUsage(AttributeTargets.Class | AttributeTargets.Method)]
public sealed class AllowUnapprovedArtistAttribute : Attribute;

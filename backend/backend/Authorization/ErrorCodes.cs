namespace backend.Authorization;

public static class ErrorCodes
{
    public const string NotAuthenticated =
        "NOT_AUTHENTICATED";
    public const string AccessDenied =
        "ACCESS_DENIED";
    public const string ClientProfileNotFound =
        "CLIENT_PROFILE_NOT_FOUND";

    public const string ArtistProfileNotFound =
        "ARTIST_PROFILE_NOT_FOUND";

    /// <summary>SLK-64: the artist's account has not been approved by the owner.</summary>
    public const string ArtistNotAuthorized =
        "ARTIST_NOT_AUTHORIZED";
}
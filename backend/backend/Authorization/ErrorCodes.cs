namespace backend.Authorization;

/// <summary>Error codes returned to the frontend, which translates them (auth.json "errors").</summary>
public static class ErrorCodes
{
    public const string NotAuthenticated = "NOT_AUTHENTICATED";
    public const string AccessDenied = "ACCESS_DENIED";
    public const string ClientProfileNotFound = "CLIENT_PROFILE_NOT_FOUND";
}

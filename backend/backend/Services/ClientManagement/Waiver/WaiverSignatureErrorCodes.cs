namespace backend.Services.ClientManagement.Waivers;

/// <summary>Error codes returned in { code } bodies by the client waiver endpoints (Fill out waiver).</summary>
public static class WaiverSignatureErrorCodes
{
    public const string WaiverNotFound = "WAIVER_NOT_FOUND";

    /// <summary>The owner saved a new version of the waiver while the client was reading it.</summary>
    public const string VersionOutdated = "WAIVER_VERSION_OUTDATED";
}

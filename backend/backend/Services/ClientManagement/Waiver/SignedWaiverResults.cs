using backend.Models.ClientManagement.Waivers;

namespace backend.Services.ClientManagement.Waivers;

public enum RequiredWaiversOutcome
{
    Found,
    ServicesRequired,
    ServiceNotFound,
}

/// <summary>A waiver the services require, with the client's signed waiver of its current version if any.</summary>
public sealed record RequiredWaiver(Waiver Waiver, SignedWaiver? SignedWaiver)
{
    public bool Signed => SignedWaiver is not null;
}

/// <summary>A waiver the client has not signed yet, needed by an appointment starting at NeededBy.</summary>
public sealed record PendingWaiver(Waiver Waiver, DateTimeOffset NeededBy);

public sealed record RequiredWaiversResult(RequiredWaiversOutcome Outcome, IReadOnlyList<RequiredWaiver> Waivers);

public enum SignWaiverOutcome
{
    Signed,
    AlreadySigned,
    WaiverNotFound,
    VersionOutdated,
}

public sealed record SignWaiverResult(SignWaiverOutcome Outcome, SignedWaiver? SignedWaiver);

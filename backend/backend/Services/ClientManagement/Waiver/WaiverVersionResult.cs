using backend.Models.ClientManagement.Waivers;

namespace backend.Services.ClientManagement.Waivers;

public enum WaiverVersionOutcome
{
    /// <summary>The next version was saved.</summary>
    Created,

    /// <summary>No waiver has this id.</summary>
    WaiverNotFound,

    /// <summary>The text is the same as the current version, so nothing was saved.</summary>
    Unchanged,
}

/// <summary>What happened when the Owner saved an edit; Waiver is null only when it was not found.</summary>
public sealed record WaiverVersionResult(WaiverVersionOutcome Outcome, Waiver? Waiver);

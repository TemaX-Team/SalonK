using backend.DTOs.ClientManagement.Waivers;
using backend.Models.ClientManagement.Waivers;
using backend.Services.ClientManagement.Waivers;

namespace backend.Tests.Unit;

/// <summary>WaiverVersionHelper: builds a waiver version from a request and compares versions' text.</summary>
public class WaiverVersionHelperTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 14, 15, 0, 0, TimeSpan.Zero);

    [Fact]
    public void NewVersion_TrimsTheTextAndSetsItsNumberWaiverAndDate()
    {
        var version = WaiverVersionHelper.NewVersion(new WaiverId(4), 3, new CreateWaiverDTO
        {
            TitleFr = "  Cils ",
            TitleEn = " Lashes",
            BodyFr = "Risque d'allergie.  ",
            BodyEn = "\tAllergy risk.\n",
        }, Now);

        Assert.Equal(new WaiverId(4), version.WaiverId);
        Assert.Equal(3, version.VersionNumber);
        Assert.Equal("Cils", version.TitleFr);
        Assert.Equal("Lashes", version.TitleEn);
        Assert.Equal("Risque d'allergie.", version.BodyFr);
        Assert.Equal("Allergy risk.", version.BodyEn);
        Assert.Equal(Now, version.CreatedAt);
    }

    [Fact]
    public void HasSameText_WhenTitlesAndBodiesMatch_IsTrue_WhateverTheNumberAndDate()
    {
        var current = Version();
        var next = WaiverVersionHelper.NewVersion(
            current.WaiverId,
            2,
            new CreateWaiverDTO { TitleFr = " Cils", TitleEn = "Lashes", BodyFr = "Texte ", BodyEn = "Text" },
            Now);

        Assert.True(WaiverVersionHelper.HasSameText(current, next));
    }

    [Theory]
    [InlineData("TitleFr")]
    [InlineData("TitleEn")]
    [InlineData("BodyFr")]
    [InlineData("BodyEn")]
    public void HasSameText_WhenAnyTitleOrBodyDiffers_IsFalse(string field)
    {
        var current = Version();
        var next = field switch
        {
            "TitleFr" => Version(titleFr: "Autre"),
            "TitleEn" => Version(titleEn: "Other"),
            "BodyFr" => Version(bodyFr: "Autre texte"),
            _ => Version(bodyEn: "Other text"),
        };

        Assert.False(WaiverVersionHelper.HasSameText(current, next));
    }

    private static WaiverVersion Version(
        string titleFr = "Cils",
        string titleEn = "Lashes",
        string bodyFr = "Texte",
        string bodyEn = "Text") => new()
    {
        WaiverId = new WaiverId(1),
        VersionNumber = 1,
        TitleFr = titleFr,
        TitleEn = titleEn,
        BodyFr = bodyFr,
        BodyEn = bodyEn,
        CreatedAt = Now.AddDays(-3),
    };
}

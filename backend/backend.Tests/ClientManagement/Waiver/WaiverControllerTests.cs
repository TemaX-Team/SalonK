using System.Reflection;
using backend.Controllers.ClientManagement.Waivers;
using backend.DTOs.ClientManagement.Waivers;
using backend.Services.ClientManagement;
using backend.Services.ClientManagement.Waivers;
using backend.Tests.TestDoubles;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Tests.Unit;

/// <summary>
/// WaiverController's actions and access rules, without a database.
/// The full HTTP behaviour (401/403/400) is in WaiverApiTests.
/// </summary>
public class WaiverControllerTests
{
    [Fact]
    public async Task CreateWaiver_Returns201PointingAtTheNewWaiver()
    {
        var sut = Controller();

        var result = await sut.CreateWaiver(Request("Extensions de cils", "Texte"), CancellationToken.None);

        var created = Assert.IsType<CreatedAtActionResult>(result.Result);
        Assert.Equal(nameof(WaiverController.GetWaiver), created.ActionName);
        Assert.Equal(1u, created.RouteValues?["waiverId"]);
        var body = Assert.IsType<WaiverResponseDTO>(created.Value);
        Assert.Equal(1u, body.WaiverId);
        Assert.Equal(1, body.VersionNumber);
        Assert.Equal("Extensions de cils", body.TitleFr);
        Assert.Equal("Texte", body.BodyFr);
        Assert.True(body.Active);
    }

    [Fact]
    public async Task GetWaivers_ReturnsEachWaiverWithItsCurrentVersion()
    {
        var sut = Controller(
            InMemoryWaiverRepository.Waiver(1, "Cils", versions: 2),
            InMemoryWaiverRepository.Waiver(2, "Allergies"));

        var result = await sut.GetWaivers(CancellationToken.None);

        var ok = Assert.IsType<OkObjectResult>(result.Result);
        var body = Assert.IsAssignableFrom<IReadOnlyList<WaiverResponseDTO>>(ok.Value);
        Assert.Equal(["Cils", "Allergies"], body.Select(w => w.TitleFr));
        Assert.Equal(2, body[0].VersionNumber);
        Assert.Equal("Cils v2", body[0].BodyFr);
        Assert.Equal(new DateTimeOffset(2026, 12, 2, 12, 0, 0, TimeSpan.Zero), body[0].UpdatedAt);
        Assert.Equal(new DateTimeOffset(2026, 12, 1, 12, 0, 0, TimeSpan.Zero), body[0].CreatedAt);
    }

    [Fact]
    public async Task GetWaiver_ReturnsTheWaiverOr404()
    {
        var sut = Controller(InMemoryWaiverRepository.Waiver(4, "Cils"));

        var found = await sut.GetWaiver(4, CancellationToken.None);
        var missing = await sut.GetWaiver(5, CancellationToken.None);

        var body = Assert.IsType<WaiverResponseDTO>(Assert.IsType<OkObjectResult>(found.Result).Value);
        Assert.Equal("Cils", body.TitleFr);
        Assert.IsType<NotFoundResult>(missing.Result);
    }

    [Fact]
    public async Task GetWaiverVersions_ReturnsTheHistoryNewestFirstOr404()
    {
        var sut = Controller(InMemoryWaiverRepository.Waiver(1, "Cils", versions: 2));

        var found = await sut.GetWaiverVersions(1, CancellationToken.None);
        var missing = await sut.GetWaiverVersions(2, CancellationToken.None);

        var body = Assert.IsAssignableFrom<IReadOnlyList<WaiverVersionResponseDTO>>(
            Assert.IsType<OkObjectResult>(found.Result).Value);
        Assert.Equal([2, 1], body.Select(v => v.VersionNumber));
        Assert.Equal("Cils v1", body[1].BodyFr);
        Assert.Equal(11u, body[1].WaiverVersionId);
        Assert.Equal(1u, body[1].WaiverId);
        Assert.IsType<NotFoundResult>(missing.Result);
    }

    [Fact]
    public async Task CreateWaiverVersion_Returns201WithTheNewCurrentVersion()
    {
        var sut = Controller(InMemoryWaiverRepository.Waiver(1, "Cils"));

        var result = await sut.CreateWaiverVersion(1, Request("Cils", "Nouveau texte"), CancellationToken.None);

        var created = Assert.IsType<CreatedAtActionResult>(result.Result);
        Assert.Equal(nameof(WaiverController.GetWaiver), created.ActionName);
        Assert.Equal(1u, created.RouteValues?["waiverId"]);
        var body = Assert.IsType<WaiverResponseDTO>(created.Value);
        Assert.Equal(2, body.VersionNumber);
        Assert.Equal("Nouveau texte", body.BodyFr);
    }

    [Fact]
    public async Task CreateWaiverVersion_ForUnknownWaiver_Returns404()
    {
        var result = await Controller().CreateWaiverVersion(3, Request("Cils", "Texte"), CancellationToken.None);

        Assert.IsType<NotFoundResult>(result.Result);
    }

    [Fact]
    public async Task CreateWaiverVersion_WithUnchangedText_Returns400()
    {
        var sut = Controller(InMemoryWaiverRepository.Waiver(1, "Cils"));

        var result = await sut.CreateWaiverVersion(1, new CreateWaiverDTO
        {
            TitleFr = "Cils",
            TitleEn = "Cils (EN)",
            BodyFr = "Cils v1",
            BodyEn = "Cils v1 (EN)",
        }, CancellationToken.None);

        var badRequest = Assert.IsType<BadRequestObjectResult>(result.Result);
        var problem = Assert.IsType<ValidationProblemDetails>(badRequest.Value);
        Assert.Contains(WaiverController.UnchangedErrorKey, problem.Errors.Keys);
    }

    // PR review: clients and artists can read waivers, but only the Owner adds or edits them.
    // The client's signing actions are covered in WaiverControllerSignedWaiverTests.
    [Fact]
    public void EverySignedInRole_ReadsWaivers_OnlyTheOwnerChangesThem()
    {
        string[] signing =
        [
            nameof(WaiverController.GetRequiredWaivers),
            nameof(WaiverController.GetPendingWaivers),
            nameof(WaiverController.GetSignedWaivers),
            nameof(WaiverController.RecordSignedWaiver),
        ];
        var authorize = typeof(WaiverController).GetCustomAttribute<AuthorizeAttribute>();
        var actions = typeof(WaiverController)
            .GetMethods(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly)
            .Where(action => action.GetCustomAttribute<Microsoft.AspNetCore.Mvc.Routing.HttpMethodAttribute>() is not null)
            .Where(action => !signing.Contains(action.Name))
            .ToList();

        Assert.NotNull(authorize);
        Assert.Equal([Roles.Artist, Roles.Client, Roles.Owner], authorize.Roles!.Split(',').Order());
        Assert.All(actions.Where(a => a.GetCustomAttribute<HttpPostAttribute>() is not null), post =>
            Assert.Equal(Roles.Owner, post.GetCustomAttribute<AuthorizeAttribute>()?.Roles));
        Assert.All(actions.Where(a => a.GetCustomAttribute<HttpGetAttribute>() is not null), get =>
            Assert.Null(get.GetCustomAttribute<AuthorizeAttribute>()));
        Assert.DoesNotContain(actions, action => action.GetCustomAttribute<AllowAnonymousAttribute>() is not null);
    }

    // PR review: the route follows the controller name, like ArtistController.
    [Fact]
    public void Route_IsBuiltFromTheControllerName()
    {
        var route = typeof(WaiverController).GetCustomAttribute<RouteAttribute>();

        Assert.Equal(backend.Routing.ApiRoutes.V1 + "/[controller]s", route?.Template);
    }

    // Versions can only be added: there is no way to change or remove one.
    [Fact]
    public void NoAction_ChangesOrDeletesAWaiver()
    {
        var verbs = typeof(WaiverController)
            .GetMethods(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly)
            .SelectMany(action => action.GetCustomAttributes<Microsoft.AspNetCore.Mvc.Routing.HttpMethodAttribute>())
            .SelectMany(attribute => attribute.HttpMethods)
            .Distinct()
            .Order();

        Assert.Equal(["GET", "POST"], verbs);
    }

    private static WaiverController Controller(params backend.Models.ClientManagement.Waivers.Waiver[] waivers) =>
        new(
            TestWaiverServices.Create(new InMemoryWaiverRepository(waivers)),
            new ClientService(new TestClientRepository(), new ClientReportQueryService(new TestClientReportRepository())));

    private static CreateWaiverDTO Request(string title, string body) => new()
    {
        TitleFr = title,
        TitleEn = title,
        BodyFr = body,
        BodyEn = body,
    };
}

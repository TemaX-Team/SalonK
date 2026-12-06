using backend.Routing;
using backend.Services.Clients;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers.V2;

/// <summary>Client endpoints for API v2. The actions are in <see cref="ClientsControllerBase"/>.</summary>
[Route(ApiRoutes.V2 + "/clients")]
public class ClientsController : ClientsControllerBase
{
    public ClientsController(
        IClientService clientService,
        IClientScheduleService clientScheduleService)
        : base(clientService, clientScheduleService)
    {
    }
}

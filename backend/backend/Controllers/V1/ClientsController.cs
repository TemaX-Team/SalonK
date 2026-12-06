using backend.Routing;
using backend.Services.Clients;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers.V1;

/// <summary>Client endpoints for API v1. The actions are in <see cref="ClientsControllerBase"/>.</summary>
[Route(ApiRoutes.V1 + "/clients")]
public class ClientsController : ClientsControllerBase
{
    public ClientsController(
        IClientService clientService,
        IClientScheduleService clientScheduleService)
        : base(clientService, clientScheduleService)
    {
    }
}

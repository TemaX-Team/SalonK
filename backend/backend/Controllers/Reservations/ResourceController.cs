using backend.Routing;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers.Reservations
{
    [Route($"api/{ApiRoutes.V1}/[controller]")]
    [ApiController]
    public class ResourceController : ControllerBase
    {
    }
}

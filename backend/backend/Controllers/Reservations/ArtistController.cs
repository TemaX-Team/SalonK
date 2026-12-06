using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using backend.Routing;

namespace backend.Controllers.Reservations
{
    [Route($"api/{ApiRoutes.V1}/[controller]")]
    [ApiController]
    public class ArtistController : ControllerBase
    {
    }
}

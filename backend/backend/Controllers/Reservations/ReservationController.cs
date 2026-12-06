using backend.Routing;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;


namespace backend.Controllers.Reservations
{
    [ApiController]
    [Authorize(Roles = "Artist")]
    [Route($"api/{ApiRoutes.V1}/[controller]")]
    public class ReservationController : ControllerBase
    {

    }
}

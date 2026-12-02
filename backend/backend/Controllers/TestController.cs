using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

[ApiController]
[Route("api/[controller]")]
public class TestController : ControllerBase
{
    [AllowAnonymous]
    [HttpGet("public")]
    public IActionResult Public()
    {
        return Ok("Public endpoint working!");
    }

    [Authorize]
    [HttpGet("private")]
    public IActionResult Private()
    {
        return Ok(new
        {
            Message = "Authentication successful!",
            IsAuthenticated = User.Identity?.IsAuthenticated,
            Subject = User.FindFirst("sub")?.Value
        });
    }
}
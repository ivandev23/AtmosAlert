using Microsoft.AspNetCore.Mvc;

namespace AtmosAlert.Api.Controllers;

[ApiController]
[Route("api/health")]
public sealed class HealthController : ControllerBase
{
    [HttpGet]
    public IActionResult Get() => Ok(new { status = "ok", app = "AtmosAlert" });
}

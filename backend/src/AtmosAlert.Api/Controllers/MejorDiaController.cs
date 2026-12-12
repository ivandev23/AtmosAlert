using AtmosAlert.Api.Mapping;
using AtmosAlert.Api.Validation;
using AtmosAlert.Application.UseCases;
using AtmosAlert.Domain.ValueObjects;
using Microsoft.AspNetCore.Mvc;

namespace AtmosAlert.Api.Controllers;

[ApiController]
[Route("api/mejor-dia")]
public sealed class MejorDiaController(ConsultarMejorDia mejorDia) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Get(
        [FromQuery] double? lat,
        [FromQuery] double? lon,
        [FromQuery] string? actividad,
        [FromQuery] string? unidad,
        CancellationToken ct)
    {
        if (!SolicitudClima.TryCrear(lat, lon, actividad, true, out var punto, out var act, out var errores))
            return BadRequest(new ValidationProblemDetails(errores));

        if (!SolicitudClima.TryUnidad(unidad, out var unidadTemperatura))
            return BadRequest(new ValidationProblemDetails(new Dictionary<string, string[]>
            {
                ["unidad"] = [SolicitudClima.MensajeUnidad],
            }));

        var r = await mejorDia.EjecutarAsync(punto, act, LimitesPorActividad.Para(act), unidadTemperatura, ct);

        return Ok(MejorDiaMapper.A(r));
    }
}

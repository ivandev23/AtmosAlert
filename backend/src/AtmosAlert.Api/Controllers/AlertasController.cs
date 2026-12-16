using AtmosAlert.Api.Mapping;
using AtmosAlert.Api.Validation;
using AtmosAlert.Application.UseCases;
using Microsoft.AspNetCore.Mvc;

namespace AtmosAlert.Api.Controllers;

[ApiController]
[Route("api/alertas")]
public sealed class AlertasController(ConsultarAlertas alertas, TimeProvider reloj) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Get(
        [FromQuery] double? lat,
        [FromQuery] double? lon,
        CancellationToken ct)
    {
        if (!SolicitudClima.TryCrear(lat, lon, null, false, out var punto, out _, out var errores))
            return BadRequest(new ValidationProblemDetails(errores));

        var r = await alertas.EjecutarAsync(punto, ct);
        var ahora = reloj.GetUtcNow();

        return Ok(new
        {
            estado = RespuestaMapper.Estado(r.Estado),
            alertas = r.Alertas.Where(a => a.EstaVigente(ahora)).Select(a => new
            {
                evento = a.Evento,
                severidad = a.Severidad,
                titular = a.Titular,
                zona = a.Zona,
                inicio = a.Inicio,
                expira = a.Expira,
                fuente = "NWS",
                categoria = a.Categoria,
                descripcion = a.Descripcion,
                recomendacion = a.Recomendacion,
            }),
        });
    }
}

using AtmosAlert.Api.Validation;
using AtmosAlert.Application.UseCases;
using Microsoft.AspNetCore.Mvc;

namespace AtmosAlert.Api.Controllers;

[ApiController]
[Route("api/lluvia")]
public sealed class LluviaController(ConsultarLluvia lluvia) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Get(
        [FromQuery] double? lat,
        [FromQuery] double? lon,
        CancellationToken ct)
    {
        if (!SolicitudClima.TryCrear(lat, lon, null, false, out var punto, out _, out var errores))
            return BadRequest(new ValidationProblemDetails(errores));

        var r = await lluvia.EjecutarAsync(punto, ct);

        return Ok(new
        {
            fuente = "Open-Meteo",
            zonaHoraria = r.ZonaHoraria,
            actualizado = r.ActualizadoLocal,
            ahora = new
            {
                probabilidadLluvia = r.ProbabilidadActualPct,
                precipitacionMm = r.PrecipitacionActualMm,
            },
            horas = r.Horas.Select(h => new
            {
                hora = h.HoraLocal,
                probabilidadLluvia = h.ProbabilidadLluviaPct,
                precipitacionMm = h.PrecipitacionMm,
            }),
            dias = r.Dias.Select(d => new
            {
                fecha = d.Fecha,
                probabilidadMaxLluvia = d.ProbabilidadLluviaPct,
                precipitacionMm = d.PrecipitacionMm,
            }),
        });
    }
}

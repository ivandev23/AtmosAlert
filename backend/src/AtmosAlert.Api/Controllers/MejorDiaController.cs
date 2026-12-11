using AtmosAlert.Api.Mapping;
using AtmosAlert.Api.Validation;
using AtmosAlert.Application.UseCases;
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
        CancellationToken ct)
    {
        if (!SolicitudClima.TryCrear(lat, lon, actividad, true, out var punto, out var act, out var errores))
            return BadRequest(new ValidationProblemDetails(errores));

        var r = await mejorDia.EjecutarAsync(punto, act, ct);

        return Ok(new
        {
            actividad = act.ToString().ToLowerInvariant(),
            estadoAlertas = RespuestaMapper.Estado(r.EstadoAlertas),
            mejorFecha = r.MejorFecha,
            dias = r.Dias.Select(d => new
            {
                fecha = d.Fecha,
                puntaje = d.Puntaje,
                recomendacion = RespuestaMapper.Codigo(d.Recomendacion),
                etiqueta = RespuestaMapper.Etiqueta(d.Recomendacion),
                hayAlerta = d.HayAlerta,
                motivo = d.Motivo,
                codigoClima = d.CodigoClima,
                probabilidadLluvia = d.ProbabilidadLluviaPct,
                limiteLluvia = d.LimiteLluviaPct,
                temperaturaMin = d.TemperaturaMinC,
                temperaturaMax = d.TemperaturaMaxC,
                limiteTemperaturaMin = d.LimiteTemperaturaMinC,
                limiteTemperaturaMax = d.LimiteTemperaturaMaxC,
                detalle = new
                {
                    lluvia = d.Detalle.PuntosLluvia,
                    temperatura = d.Detalle.PuntosTemperatura,
                    viento = d.Detalle.PuntosViento,
                    uv = d.Detalle.PuntosUv,
                },
            }),
        });
    }
}

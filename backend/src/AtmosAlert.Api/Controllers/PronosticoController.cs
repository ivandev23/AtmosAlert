using AtmosAlert.Api.Validation;
using AtmosAlert.Application.Ports;
using AtmosAlert.Application.UseCases;
using Microsoft.AspNetCore.Mvc;

namespace AtmosAlert.Api.Controllers;

[ApiController]
[Route("api/pronostico")]
public sealed class PronosticoController(ConsultarPronostico pronostico) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Get(
        [FromQuery] double? lat,
        [FromQuery] double? lon,
        CancellationToken ct)
    {
        if (!SolicitudClima.TryCrear(lat, lon, null, false, out var punto, out _, out var errores))
            return BadRequest(new ValidationProblemDetails(errores));

        var p = await pronostico.EjecutarAsync(punto, ct);

        return Ok(new
        {
            zonaHoraria = p.ZonaHoraria,
            fuenteActual = p.FuenteActual is null ? null : new
            {
                estado = p.FuenteActual.Estado switch
                {
                    EstadoObservacion.Real => "real",
                    EstadoObservacion.NoDisponible => "no_disponible",
                    _ => "modelo",
                },
                estacionId = p.FuenteActual.EstacionId,
                estacionNombre = p.FuenteActual.EstacionNombre,
                distanciaKm = p.FuenteActual.DistanciaKm,
            },
            actual = new
            {
                actualizado = p.Actual.ActualizadoLocal,
                temperatura = p.Actual.TemperaturaC,
                sensacionTermica = p.Actual.SensacionC,
                humedad = p.Actual.HumedadPct,
                vientoKmh = p.Actual.VientoKmh,
                codigoClima = p.Actual.CodigoClima,
            },
            dias = p.Dias.Select(d => new
            {
                fecha = d.Fecha,
                codigoClima = d.CodigoClima,
                maxima = d.TemperaturaMaxC,
                minima = d.TemperaturaMinC,
                probabilidadLluvia = d.ProbabilidadLluviaPct,
                vientoMaxKmh = d.VientoKmh,
                uv = d.Uv,
            }),
        });
    }
}

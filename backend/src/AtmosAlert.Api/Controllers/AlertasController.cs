using AtmosAlert.Api.Mapping;
using AtmosAlert.Api.Validation;
using AtmosAlert.Application.UseCases;
using AtmosAlert.Domain.Entities;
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
        return Ok(MapearRespuesta(r, reloj.GetUtcNow()));
    }

    [HttpGet("destacadas")]
    public async Task<IActionResult> GetDestacadas(
        [FromQuery] int limite = 12,
        CancellationToken ct = default)
    {
        var r = await alertas.EjecutarDestacadasAsync(Math.Clamp(limite, 1, 25), ct);
        return Ok(MapearRespuesta(r, reloj.GetUtcNow()));
    }

    private static object MapearRespuesta(ResultadoAlertas r, DateTimeOffset ahora) => new
    {
        estado = RespuestaMapper.Estado(r.Estado),
        alertas = r.Alertas.Where(a => a.EstaVigente(ahora)).Select(a => new
        {
            id = a.IdAlerta,
            evento = a.Evento,
            eventoOriginal = a.EventoOriginal,
            tipo = a.Tipo,
            severidad = a.Severidad,
            urgencia = a.Urgencia,
            certeza = a.Certeza,
            titular = a.Titular,
            titularOriginal = a.TitularOriginal,
            zona = a.Zona,
            inicio = a.Inicio,
            expira = a.Expira,
            zonaHorariaNws = a.ZonaHorariaNws,
            fuente = "NWS",
            categoria = a.Categoria,
            descripcion = a.Descripcion,
            descripcionOriginal = a.DescripcionOriginal,
            recomendacion = a.Recomendacion,
            instruccionOriginal = a.InstruccionOriginal,
            traduccionAutomatica = a.TraduccionAutomatica,
            traduccionFallida = a.TraduccionFallida,
            latitud = a.Latitud,
            longitud = a.Longitud,
        }),
    };
}

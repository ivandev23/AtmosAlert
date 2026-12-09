using AtmosAlert.Api.Validation;
using AtmosAlert.Application.UseCases;
using Microsoft.AspNetCore.Mvc;

namespace AtmosAlert.Api.Controllers;

[ApiController]
[Route("api/mapa")]
public sealed class MapaController(ConsultarViento viento) : ControllerBase
{
    /// <summary>Viento actual en una cuadrícula (máximo 100 puntos) del área visible del mapa.</summary>
    [HttpGet("viento")]
    public async Task<IActionResult> GetViento(
        [FromQuery] double? norte,
        [FromQuery] double? sur,
        [FromQuery] double? este,
        [FromQuery] double? oeste,
        [FromQuery] int? maxPuntos,
        CancellationToken ct)
    {
        if (!SolicitudMapa.TryCrear(norte, sur, este, oeste, maxPuntos, out var area, out var max, out var errores))
            return BadRequest(new ValidationProblemDetails(errores));

        var r = await viento.EjecutarAsync(area, max, ct);

        return Ok(new
        {
            fuente = "Open-Meteo",
            pasoGrados = r.PasoGrados,
            puntos = r.Puntos.Select(p => new
            {
                lat = p.Punto.Latitud,
                lon = p.Punto.Longitud,
                velocidadKmh = p.VelocidadKmh,
                direccionGrados = p.DireccionGrados,
                rafagaKmh = p.RafagaKmh,
                hora = p.Hora,
            }),
        });
    }
}

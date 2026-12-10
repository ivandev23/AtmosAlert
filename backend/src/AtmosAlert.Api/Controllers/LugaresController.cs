using AtmosAlert.Api.Validation;
using AtmosAlert.Application.UseCases;
using Microsoft.AspNetCore.Mvc;

namespace AtmosAlert.Api.Controllers;

[ApiController]
[Route("api/lugares")]
public sealed class LugaresController(BuscarLugares buscarLugares) : ControllerBase
{
    [HttpGet("buscar")]
    public async Task<IActionResult> Buscar(
        [FromQuery] string? q,
        [FromQuery] string? pais,
        CancellationToken ct)
    {
        if (!SolicitudLugares.TryCrear(q, pais, out var consulta, out var codigosPais, out var errores))
            return BadRequest(new ValidationProblemDetails(errores));

        var lista = await buscarLugares.EjecutarAsync(consulta, codigosPais, ct);

        return Ok(new
        {
            fuente = "Open-Meteo",
            lugares = lista.Select(l => new
            {
                nombre = l.Nombre,
                region = l.Region,
                pais = l.Pais,
                codigoPais = l.CodigoPais,
                latitud = l.Latitud,
                longitud = l.Longitud,
                zonaHoraria = l.ZonaHoraria,
            }),
        });
    }
}

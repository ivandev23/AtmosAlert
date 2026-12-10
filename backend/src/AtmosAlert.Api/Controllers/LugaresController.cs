using AtmosAlert.Api.Validation;
using AtmosAlert.Application.UseCases;
using Microsoft.AspNetCore.Mvc;

namespace AtmosAlert.Api.Controllers;

[ApiController]
[Route("api/lugares")]
public sealed class LugaresController(
    BuscarLugares buscarLugares,
    ObtenerLugarPorCoordenadas lugarPorCoordenadas) : ControllerBase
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

    [HttpGet("reverso")]
    public async Task<IActionResult> Reverso(
        [FromQuery] double? lat,
        [FromQuery] double? lon,
        CancellationToken ct)
    {
        if (!SolicitudClima.TryCrear(lat, lon, null, false, out var punto, out _, out var errores))
            return BadRequest(new ValidationProblemDetails(errores));

        var lugar = await lugarPorCoordenadas.EjecutarAsync(punto, ct);
        if (lugar is null)
            return Ok(new { encontrado = false, fuente = "OpenStreetMap Nominatim" });

        return Ok(new
        {
            encontrado = true,
            fuente = "OpenStreetMap Nominatim",
            nombre = lugar.Nombre,
            region = lugar.Region,
            pais = lugar.Pais,
            codigoPais = lugar.CodigoPais,
        });
    }
}

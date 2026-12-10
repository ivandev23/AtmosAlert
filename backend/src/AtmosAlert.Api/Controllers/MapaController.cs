using AtmosAlert.Api.Validation;
using AtmosAlert.Application.UseCases;
using AtmosAlert.Domain.Entities;
using AtmosAlert.Domain.Services;
using Microsoft.AspNetCore.Mvc;

namespace AtmosAlert.Api.Controllers;

[ApiController]
[Route("api/mapa")]
public sealed class MapaController(
    ConsultarViento viento,
    ConsultarLluviaMapa lluvia,
    ConsultarCiclones ciclones,
    ObtenerLugarPorCoordenadas lugarPorCoordenadas,
    TimeProvider reloj,
    IHostEnvironment entorno) : ControllerBase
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

    /// <summary>Pronóstico de lluvia actual en una cuadrícula (máximo 100 puntos) del área visible del mapa.</summary>
    [HttpGet("lluvia")]
    public async Task<IActionResult> GetLluvia(
        [FromQuery] double? norte,
        [FromQuery] double? sur,
        [FromQuery] double? este,
        [FromQuery] double? oeste,
        [FromQuery] int? maxPuntos,
        CancellationToken ct)
    {
        if (!SolicitudMapa.TryCrear(norte, sur, este, oeste, maxPuntos, out var area, out var max, out var errores))
            return BadRequest(new ValidationProblemDetails(errores));

        var r = await lluvia.EjecutarAsync(area, max, ct);

        return Ok(new
        {
            fuente = "Open-Meteo",
            esModelo = true,
            pasoGrados = r.PasoGrados,
            puntos = r.Puntos.Select(p => new
            {
                lat = p.Punto.Latitud,
                lon = p.Punto.Longitud,
                precipitacionMmh = p.PrecipitacionMmh,
                probabilidadPct = p.ProbabilidadPct,
                hora = p.Hora,
            }),
        });
    }

    /// <summary>Nombre del lugar más cercano a unas coordenadas tocadas en el mapa.</summary>
    [HttpGet("lugar")]
    public async Task<IActionResult> GetLugar(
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

    /// <summary>
    /// Ciclones tropicales activos en todo el mundo (GDACS). En desarrollo se puede pasar
    /// <c>fecha</c> (ISO 8601) para revisar cómo se veía el mapa en un momento pasado.
    /// </summary>
    [HttpGet("ciclones")]
    public async Task<IActionResult> GetCiclones([FromQuery] DateTimeOffset? fecha, CancellationToken ct)
    {
        if (fecha is not null && !entorno.IsDevelopment())
            return BadRequest(new ValidationProblemDetails(new Dictionary<string, string[]>
            {
                ["fecha"] = ["fecha solo está disponible en desarrollo."],
            }));

        var ahora = fecha ?? reloj.GetUtcNow();
        var lista = await ciclones.EjecutarAsync(ahora, ct);

        return Ok(new
        {
            fuente = "GDACS",
            consultado = ahora,
            ciclones = lista.Select(c => new
            {
                id = c.Id,
                nombre = c.Nombre,
                agencia = c.Agencia,
                alerta = c.Alerta switch
                {
                    NivelAlertaCiclon.Roja => "roja",
                    NivelAlertaCiclon.Naranja => "naranja",
                    _ => "verde",
                },
                categoria = Categoria(c.Actual!.Categoria),
                esHuracan = ClasificacionCiclon.EsHuracan(c.Actual!.Categoria),
                actual = Punto(c.Actual!),
                trayectoria = c.Observados.Select(Punto),
                pronostico = c.Pronosticados.Select(Punto),
                cono = c.Cono.Select(p => new[] { p.Latitud, p.Longitud }),
                reporte = c.UrlReporte,
            }),
        });
    }

    private static object Punto(PuntoTrayectoria p) => new
    {
        lat = p.Punto.Latitud,
        lon = p.Punto.Longitud,
        fecha = p.Fecha,
        vientoKmh = p.VientoKmh,
        rafagaKmh = p.RafagaKmh,
        presionHpa = p.PresionHpa,
        categoria = Categoria(p.Categoria),
    };

    private static string Categoria(CategoriaCiclon c) => c switch
    {
        CategoriaCiclon.DepresionTropical => "depresion",
        CategoriaCiclon.TormentaTropical => "tormenta",
        CategoriaCiclon.Categoria1 => "cat1",
        CategoriaCiclon.Categoria2 => "cat2",
        CategoriaCiclon.Categoria3 => "cat3",
        CategoriaCiclon.Categoria4 => "cat4",
        _ => "cat5",
    };
}

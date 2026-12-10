using System.Globalization;
using System.Net;
using System.Text.Json;
using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Entities;
using AtmosAlert.Domain.ValueObjects;
using Microsoft.Extensions.Logging;

namespace AtmosAlert.Infrastructure.Weather;

/// <summary>
/// Ciclones tropicales de todo el mundo desde GDACS (Global Disaster Alert and Coordination
/// System, ONU y Comisión Europea). Usa los avisos de NHC, JTWC y otras agencias.
/// Por cada ciclón: lista de eventos → detalle → línea de tiempo de avisos y cono de incertidumbre.
/// </summary>
public sealed class GdacsCycloneProvider(HttpClient http, ILogger<GdacsCycloneProvider> log) : ICycloneProvider
{
    private const int DiasAtras = 10;
    private const int MaximoCiclones = 12;

    public async Task<IReadOnlyList<CiclonTropical>> GetRecientesAsync(DateTimeOffset ahora, CancellationToken ct)
    {
        var desde = ahora.AddDays(-DiasAtras).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
        var hasta = ahora.AddDays(1).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
        // GDACS SEARCH omite alertas Green (ciclones en mar abierto) si no se pide alertlevel explícito.
        using var resp = await http.GetAsync(
            $"gdacsapi/api/events/geteventlist/SEARCH?eventlist=TC&alertlevel=Green,Orange,Red&fromDate={desde}&toDate={hasta}",
            ct);
        // GDACS responde 204 cuando no hay eventos en el rango.
        if (resp.StatusCode == HttpStatusCode.NoContent) return [];
        resp.EnsureSuccessStatusCode();

        using var doc = await JsonDocument.ParseAsync(await resp.Content.ReadAsStreamAsync(ct), cancellationToken: ct);
        var eventos = doc.RootElement.GetProperty("features").EnumerateArray()
            .Select(f => f.GetProperty("properties"))
            .Where(p => string.Equals(Texto(p, "iscurrent"), "true", StringComparison.OrdinalIgnoreCase)
                        || (FechaGdacs(Texto(p, "todate")) is { } fin && ahora - fin <= TimeSpan.FromDays(2)))
            .Take(MaximoCiclones)
            .Select(p => new
            {
                Id = $"{p.GetProperty("eventid").GetInt64()}",
                Nombre = Texto(p, "eventname") ?? Texto(p, "name") ?? "Ciclón",
                Agencia = Texto(p, "source") ?? "GDACS",
                Alerta = Alerta(Texto(p, "alertlevel")),
                Detalle = p.TryGetProperty("url", out var u) ? Texto(u, "details") : null,
                Geometria = p.TryGetProperty("url", out var g) ? Texto(g, "geometry") : null,
                Reporte = p.TryGetProperty("url", out var r) ? Texto(r, "report") : null,
            })
            .ToList();

        var tareas = eventos.Select(async e =>
        {
            try
            {
                var trayectoria = e.Detalle is null ? [] : await TrayectoriaAsync(e.Detalle, ct);
                if (trayectoria.Count == 0) return null;
                IReadOnlyList<GeoPoint> cono = [];
                if (e.Geometria is not null)
                {
                    try
                    {
                        cono = await ConoAsync(e.Geometria, ct);
                    }
                    catch (Exception ex) when (EsFalloTransitorio(ex, ct))
                    {
                        log.LogWarning(ex, "No se pudo leer el cono del ciclón {Id} de GDACS; se muestra solo la trayectoria", e.Id);
                    }
                }
                return new CiclonTropical(e.Id, Nombre(e.Nombre), e.Agencia, e.Alerta, trayectoria, cono, e.Reporte);
            }
            catch (Exception ex) when (EsFalloTransitorio(ex, ct))
            {
                // Si falla un ciclón se muestran los demás.
                log.LogWarning(ex, "No se pudo leer el ciclón {Id} de GDACS", e.Id);
                return null;
            }
        });

        return (await Task.WhenAll(tareas)).OfType<CiclonTropical>().ToList();
    }

    private async Task<List<PuntoTrayectoria>> TrayectoriaAsync(string urlDetalle, CancellationToken ct)
    {
        using var det = await GetJsonAsync(urlDetalle, ct);
        var impactos = det.RootElement.GetProperty("properties").GetProperty("impacts");
        var urlLinea = impactos.EnumerateArray()
            .Select(i => i.TryGetProperty("resource", out var r) ? Texto(r, "timeline") : null)
            .FirstOrDefault(u => u is not null);
        if (urlLinea is null) return [];

        using var linea = await GetJsonAsync(urlLinea, ct);
        var puntos = new List<PuntoTrayectoria>();
        foreach (var it in linea.RootElement.GetProperty("channel").GetProperty("item").EnumerateArray())
        {
            var fecha = FechaAviso(Texto(it, "advisory_datetime"));
            var lat = Numero(it, "latitude");
            var lon = Numero(it, "longitude");
            var viento = Numero(it, "wind_speed");
            if (fecha is null || lat is null || lon is null || viento is null) continue;

            var presion = Numero(it, "pressure");
            puntos.Add(new PuntoTrayectoria(
                new GeoPoint(lat.Value, lon.Value),
                fecha.Value,
                // GDACS da el viento en m/s.
                Math.Round(viento.Value * 3.6, 1),
                Numero(it, "wind_gusts") is { } r and > 0 ? Math.Round(r * 3.6, 1) : null,
                presion is > 0 ? presion : null,
                Pronostico: !string.Equals(Texto(it, "actual"), "true", StringComparison.OrdinalIgnoreCase)));
        }

        // Un mismo instante puede repetirse entre avisos: se queda el último.
        return puntos
            .GroupBy(p => (p.Fecha, p.Pronostico))
            .Select(g => g.Last())
            .OrderBy(p => p.Fecha)
            .ToList();
    }

    private async Task<List<GeoPoint>> ConoAsync(string urlGeometria, CancellationToken ct)
    {
        using var geo = await GetJsonAsync(urlGeometria, ct);
        foreach (var f in geo.RootElement.GetProperty("features").EnumerateArray())
        {
            if (Texto(f.GetProperty("properties"), "Class") != "Poly_Cones") continue;
            var g = f.GetProperty("geometry");
            if (Texto(g, "type") != "Polygon") continue;
            return g.GetProperty("coordinates")[0].EnumerateArray()
                .Select(c => new GeoPoint(c[1].GetDouble(), c[0].GetDouble()))
                .ToList();
        }
        return [];
    }

    private async Task<JsonDocument> GetJsonAsync(string url, CancellationToken ct)
    {
        using var resp = await http.GetAsync(url, ct);
        resp.EnsureSuccessStatusCode();
        return await JsonDocument.ParseAsync(await resp.Content.ReadAsStreamAsync(ct), cancellationToken: ct);
    }

    /// <summary>"CHAMPI-26" → "Champi".</summary>
    internal static string Nombre(string nombre)
    {
        var baseNombre = nombre.Split('-')[0].Trim();
        return baseNombre.Length == 0
            ? nombre
            : CultureInfo.GetCultureInfo("es").TextInfo.ToTitleCase(baseNombre.ToLowerInvariant());
    }

    private static NivelAlertaCiclon Alerta(string? nivel) => nivel?.ToLowerInvariant() switch
    {
        "red" => NivelAlertaCiclon.Roja,
        "orange" => NivelAlertaCiclon.Naranja,
        _ => NivelAlertaCiclon.Verde,
    };

    /// <summary>"25 Oct 2026 18:00" (UTC).</summary>
    internal static DateTimeOffset? FechaAviso(string? s) =>
        DateTimeOffset.TryParseExact(s, ["d MMM yyyy HH:mm", "dd MMM yyyy HH:mm"], CultureInfo.InvariantCulture,
            DateTimeStyles.AssumeUniversal, out var f) ? f : null;

    /// <summary>"2026-10-25T18:00:00" (UTC).</summary>
    private static DateTimeOffset? FechaGdacs(string? s) =>
        DateTimeOffset.TryParse(s, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out var f) ? f : null;

    private static bool EsFalloTransitorio(Exception ex, CancellationToken ct) =>
        ex is HttpRequestException or JsonException or KeyNotFoundException or InvalidOperationException
        || (ex is OperationCanceledException && !ct.IsCancellationRequested);

    private static string? Texto(JsonElement e, string campo) =>
        e.TryGetProperty(campo, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;

    private static double? Numero(JsonElement e, string campo)
    {
        if (!e.TryGetProperty(campo, out var v)) return null;
        if (v.ValueKind == JsonValueKind.Number) return v.GetDouble();
        return v.ValueKind == JsonValueKind.String
            && double.TryParse(v.GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var d) ? d : null;
    }
}

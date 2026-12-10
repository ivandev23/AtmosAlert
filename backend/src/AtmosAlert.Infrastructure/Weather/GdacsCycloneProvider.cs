using System.Globalization;
using System.Net;
using System.Text.Json;
using System.Xml.Linq;
using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Entities;
using AtmosAlert.Domain.ValueObjects;
using Microsoft.Extensions.Logging;

namespace AtmosAlert.Infrastructure.Weather;

/// <summary>
/// Ciclones tropicales de todo el mundo desde GDACS (Global Disaster Alert and Coordination
/// System, ONU y Comisión Europea). Prioriza el feed RSS y archivos estáticos rápidos (~2 s)
/// con respaldo hacia el API SEARCH si el RSS no responde.
/// </summary>
public sealed class GdacsCycloneProvider(HttpClient http, ILogger<GdacsCycloneProvider> log) : ICycloneProvider
{
    private const int DiasAtras = 10;
    private const int MaximoCiclones = 12;

    private sealed record EventoCiclon(
        string Id,
        string Nombre,
        string Agencia,
        NivelAlertaCiclon Alerta,
        string? Detalle,
        string? Geometria,
        string? Reporte,
        DateTimeOffset? FechaCorte = null);

    private sealed record GeoCiclon(
        IReadOnlyList<GeoPoint> Cono,
        IReadOnlyList<PuntoTrayectoria> Trayectoria);

    public async Task<IReadOnlyList<CiclonTropical>> GetRecientesAsync(DateTimeOffset ahora, CancellationToken ct)
    {
        try
        {
            return await CargarDesdeRssAsync(ahora, ct);
        }
        catch (Exception ex) when (EsFalloTransitorio(ex, ct))
        {
            log.LogWarning(ex, "El feed RSS estático de GDACS falló; intentando respaldo SEARCH");
            return await CargarDesdeApiSearchAsync(ahora, ct);
        }
    }

    private async Task<IReadOnlyList<CiclonTropical>> CargarDesdeRssAsync(DateTimeOffset ahora, CancellationToken ct)
    {
        using var resp = await http.GetAsync("xml/rss.xml", ct);
        resp.EnsureSuccessStatusCode();

        await using var stream = await resp.Content.ReadAsStreamAsync(ct);
        var doc = await XDocument.LoadAsync(stream, LoadOptions.None, ct);

        var eventos = doc.Descendants("item")
            .Where(it => string.Equals(ElementoLocal(it, "eventtype"), "TC", StringComparison.OrdinalIgnoreCase))
            .Where(it => EstaEnVentana(ElementoLocal(it, "iscurrent"), ElementoLocal(it, "todate"), ahora))
            .Take(MaximoCiclones)
            .Select(it =>
            {
                var id = ElementoLocal(it, "eventid") ?? "";
                var episode = ElementoLocal(it, "episodeid");
                var nombre = ElementoLocal(it, "eventname") ?? "Ciclón";
                var alerta = Alerta(ElementoLocal(it, "alertlevel"));
                var fechaCorte = FechaGdacs(ElementoLocal(it, "todate"));
                var reporte = NormalizarUrlHttps(ElementoLocal(it, "link"));
                var eventRss = BuscarUrlRecurso(it, "event_rss")
                    ?? (id.Length > 0 ? $"datareport/resources/TC/{id}/rss_{id}.xml" : null);
                var geoStatic = id.Length > 0 && !string.IsNullOrWhiteSpace(episode)
                    ? $"contentdata/resources/TC/{id}/geojson_{id}_{episode}.geojson"
                    : null;
                return new EventoCiclon(id, nombre, "GDACS", alerta, eventRss, geoStatic, reporte, fechaCorte);
            })
            .Where(e => e.Id.Length > 0)
            .ToList();

        if (eventos.Count == 0) return [];

        return await CargarDetallesAsync(eventos, async (e, token) =>
        {
            var (agencia, urlTimeline, urlGeo) = await LeerRecursosEventoAsync(e.Detalle!, e.Agencia, e.Geometria, token);
            var geoTarea = LeerGeoSeguroAsync(urlGeo, e.Id, e.FechaCorte, token);
            List<PuntoTrayectoria>? trayectoria = null;
            Exception? falloTimeline = null;

            if (urlTimeline is not null)
            {
                try
                {
                    trayectoria = await TrayectoriaXmlConReintentoAsync(urlTimeline, token);
                }
                catch (Exception ex) when (EsFalloTransitorio(ex, token))
                {
                    falloTimeline = ex;
                    log.LogWarning(ex, "Falló el timeline XML de GDACS para el ciclón {Id}; usando respaldo GeoJSON", e.Id);
                }
            }

            var geo = await geoTarea;
            if ((trayectoria is null || trayectoria.Count == 0) && geo?.Trayectoria.Count > 0)
                trayectoria = [.. geo.Trayectoria];

            if (trayectoria is null)
            {
                if (falloTimeline is not null)
                    System.Runtime.ExceptionServices.ExceptionDispatchInfo.Capture(falloTimeline).Throw();
                return null;
            }
            if (trayectoria.Count == 0) return null;

            return new CiclonTropical(e.Id, Nombre(e.Nombre), agencia, e.Alerta, trayectoria, geo?.Cono ?? [], e.Reporte);
        }, ct);
    }

    private async Task<IReadOnlyList<CiclonTropical>> CargarDesdeApiSearchAsync(DateTimeOffset ahora, CancellationToken ct)
    {
        var desde = ahora.AddDays(-DiasAtras).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
        var hasta = ahora.AddDays(1).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
        using var resp = await http.GetAsync(
            $"gdacsapi/api/events/geteventlist/SEARCH?eventlist=TC&alertlevel=Green,Orange,Red&fromDate={desde}&toDate={hasta}",
            ct);
        if (resp.StatusCode == HttpStatusCode.NoContent) return [];
        resp.EnsureSuccessStatusCode();

        using var doc = await JsonDocument.ParseAsync(await resp.Content.ReadAsStreamAsync(ct), cancellationToken: ct);
        var eventos = doc.RootElement.GetProperty("features").EnumerateArray()
            .Select(f => f.GetProperty("properties"))
            .Where(p => EstaEnVentana(Texto(p, "iscurrent"), Texto(p, "todate"), ahora))
            .Take(MaximoCiclones)
            .Select(p => new EventoCiclon(
                $"{p.GetProperty("eventid").GetInt64()}",
                Texto(p, "eventname") ?? Texto(p, "name") ?? "Ciclón",
                Texto(p, "source") ?? "GDACS",
                Alerta(Texto(p, "alertlevel")),
                p.TryGetProperty("url", out var u) ? Texto(u, "details") : null,
                p.TryGetProperty("url", out var g) ? Texto(g, "geometry") : null,
                p.TryGetProperty("url", out var r) ? Texto(r, "report") : null))
            .ToList();

        if (eventos.Count == 0) return [];

        return await CargarDetallesAsync(eventos, async (e, token) =>
        {
            var trayectoria = e.Detalle is null ? [] : await TrayectoriaAsync(e.Detalle, token);
            if (trayectoria.Count == 0) return null;
            var cono = await LeerConoSeguroAsync(e.Geometria, e.Id, token);
            return new CiclonTropical(e.Id, Nombre(e.Nombre), e.Agencia, e.Alerta, trayectoria, cono, e.Reporte);
        }, ct);
    }

    private async Task<IReadOnlyList<CiclonTropical>> CargarDetallesAsync(
        IReadOnlyList<EventoCiclon> eventos,
        Func<EventoCiclon, CancellationToken, Task<CiclonTropical?>> cargar,
        CancellationToken ct)
    {
        var fallos = 0;
        var resultados = await Task.WhenAll(eventos.Select(async e =>
        {
            try
            {
                return await cargar(e, ct);
            }
            catch (Exception ex) when (EsFalloTransitorio(ex, ct))
            {
                Interlocked.Increment(ref fallos);
                log.LogWarning(ex, "No se pudo leer el ciclón {Id} de GDACS", e.Id);
                return null;
            }
        }));

        var lista = resultados.OfType<CiclonTropical>().ToList();
        if (fallos > 0)
            throw new HttpRequestException($"GDACS reportó {eventos.Count} ciclones activos, pero falló la descarga de {fallos}.");
        return lista;
    }

    private async Task<(string Agencia, string? Timeline, string? GeoJson)> LeerRecursosEventoAsync(
        string urlEventoRss, string agenciaDefecto, string? geoDefecto, CancellationToken ct)
    {
        using var resp = await GetConReintentoAsync(urlEventoRss, ct);
        resp.EnsureSuccessStatusCode();
        await using var stream = await resp.Content.ReadAsStreamAsync(ct);
        var doc = await XDocument.LoadAsync(stream, LoadOptions.None, ct);

        var urlTimeline = BuscarUrlRecurso(doc.Root!, "cyclone_timeline");
        var urlGeo = BuscarUrlRecurso(doc.Root!, "jsonEvent") ?? geoDefecto;
        var agencia = ExtraerAgenciaDeUrl(urlTimeline) ?? agenciaDefecto;
        return (agencia, urlTimeline, urlGeo);
    }

    private async Task<List<PuntoTrayectoria>> TrayectoriaXmlConReintentoAsync(string urlTimeline, CancellationToken ct)
    {
        try
        {
            return await TrayectoriaXmlAsync(urlTimeline, ct);
        }
        catch (Exception ex) when (EsFalloTransitorio(ex, ct))
        {
            await Task.Delay(120, ct);
            return await TrayectoriaXmlAsync(urlTimeline, ct);
        }
    }

    private async Task<List<PuntoTrayectoria>> TrayectoriaXmlAsync(string urlTimeline, CancellationToken ct)
    {
        using var resp = await http.GetAsync(urlTimeline, ct);
        resp.EnsureSuccessStatusCode();
        await using var stream = await resp.Content.ReadAsStreamAsync(ct);
        var doc = await XDocument.LoadAsync(stream, LoadOptions.None, ct);

        var puntos = new List<PuntoTrayectoria>();
        foreach (var it in doc.Descendants("item"))
        {
            var vientoMs = NumeroTexto(ElementoLocal(it, "wind_speed"));
            var rafagasMs = NumeroTexto(ElementoLocal(it, "wind_gusts"));
            var punto = CrearPunto(
                FechaAviso(ElementoLocal(it, "advisory_datetime")),
                NumeroTexto(ElementoLocal(it, "latitude")),
                NumeroTexto(ElementoLocal(it, "longitude")),
                vientoMs * 3.6,
                rafagasMs * 3.6,
                NumeroTexto(ElementoLocal(it, "pressure")),
                pronostico: !string.Equals(ElementoLocal(it, "actual"), "true", StringComparison.OrdinalIgnoreCase));
            if (punto is not null) puntos.Add(punto);
        }
        return NormalizarTrayectoria(puntos);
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
            var vientoMs = Numero(it, "wind_speed");
            var rafagasMs = Numero(it, "wind_gusts");
            var punto = CrearPunto(
                FechaAviso(Texto(it, "advisory_datetime")),
                Numero(it, "latitude"),
                Numero(it, "longitude"),
                vientoMs * 3.6,
                rafagasMs * 3.6,
                Numero(it, "pressure"),
                pronostico: !string.Equals(Texto(it, "actual"), "true", StringComparison.OrdinalIgnoreCase));
            if (punto is not null) puntos.Add(punto);
        }
        return NormalizarTrayectoria(puntos);
    }

    private async Task<GeoCiclon?> LeerGeoSeguroAsync(
        string? urlGeometria, string id, DateTimeOffset? fechaCorte, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(urlGeometria)) return null;
        try
        {
            using var geo = await GetJsonAsync(urlGeometria, ct);
            return ExtraerGeoCiclon(geo.RootElement, fechaCorte);
        }
        catch (Exception ex) when (EsFalloTransitorio(ex, ct))
        {
            log.LogWarning(ex, "No se pudo leer el GeoJSON del ciclón {Id} de GDACS", id);
            return null;
        }
    }

    private async Task<IReadOnlyList<GeoPoint>> LeerConoSeguroAsync(string? urlGeometria, string id, CancellationToken ct)
    {
        var geo = await LeerGeoSeguroAsync(urlGeometria, id, fechaCorte: null, ct);
        return geo?.Cono ?? [];
    }

    private static GeoCiclon ExtraerGeoCiclon(JsonElement root, DateTimeOffset? fechaCorteFallback)
    {
        List<GeoPoint> cono = [];
        var puntos = new List<PuntoTrayectoria>();
        var corte = fechaCorteFallback;

        foreach (var f in root.GetProperty("features").EnumerateArray())
        {
            var props = f.GetProperty("properties");
            var clase = Texto(props, "Class");

            if (clase == "Poly_Cones")
            {
                var g = f.GetProperty("geometry");
                if (Texto(g, "type") == "Polygon")
                {
                    cono = g.GetProperty("coordinates")[0].EnumerateArray()
                        .Select(c => new GeoPoint(c[1].GetDouble(), c[0].GetDouble()))
                        .ToList();
                }
                continue;
            }

            if (clase == "Point_Centroid")
            {
                corte ??= FechaGdacs(Texto(props, "todate"));
                continue;
            }

            if (clase is null || !clase.StartsWith("Point_", StringComparison.Ordinal))
                continue;

            var punto = CrearPunto(
                FechaTrackGeoJson(Texto(props, "trackdate")),
                Numero(props, "latitude"),
                Numero(props, "longitude"),
                Numero(props, "windspeed"),
                Numero(props, "windgusts"),
                Numero(props, "pressure"),
                pronostico: false);
            if (punto is not null) puntos.Add(punto);
        }

        if (corte is null) return new GeoCiclon(cono, []);

        var trayectoria = NormalizarTrayectoria(puntos
            .Select(p => p with { Pronostico = p.Fecha > corte.Value })
            .ToList());
        return new GeoCiclon(cono, trayectoria);
    }

    private async Task<HttpResponseMessage> GetConReintentoAsync(string url, CancellationToken ct)
    {
        try
        {
            var resp = await http.GetAsync(url, ct);
            if ((int)resp.StatusCode >= 500)
            {
                resp.Dispose();
                await Task.Delay(120, ct);
                return await http.GetAsync(url, ct);
            }
            return resp;
        }
        catch (Exception ex) when (EsFalloTransitorio(ex, ct))
        {
            await Task.Delay(120, ct);
            return await http.GetAsync(url, ct);
        }
    }

    private async Task<JsonDocument> GetJsonAsync(string url, CancellationToken ct)
    {
        using var resp = await http.GetAsync(url, ct);
        resp.EnsureSuccessStatusCode();
        return await JsonDocument.ParseAsync(await resp.Content.ReadAsStreamAsync(ct), cancellationToken: ct);
    }

    private static PuntoTrayectoria? CrearPunto(
        DateTimeOffset? fecha, double? lat, double? lon, double? vientoKmh, double? rafagasKmh, double? presion, bool pronostico)
    {
        if (fecha is null || lat is null || lon is null || vientoKmh is null) return null;
        return new PuntoTrayectoria(
            new GeoPoint(lat.Value, lon.Value),
            fecha.Value,
            Math.Round(vientoKmh.Value, 1),
            rafagasKmh is { } r and > 0 ? Math.Round(r, 1) : null,
            presion is > 0 ? presion : null,
            pronostico);
    }

    private static List<PuntoTrayectoria> NormalizarTrayectoria(List<PuntoTrayectoria> puntos) =>
        puntos
            .GroupBy(p => (p.Fecha, p.Pronostico))
            .Select(g => g.Last())
            .OrderBy(p => p.Fecha)
            .ToList();

    private static bool EstaEnVentana(string? isCurrent, string? toDate, DateTimeOffset ahora)
    {
        if (string.Equals(isCurrent, "false", StringComparison.OrdinalIgnoreCase))
            return false;
        return string.Equals(isCurrent, "true", StringComparison.OrdinalIgnoreCase)
            || (FechaGdacs(toDate) is { } fin && ahora - fin <= TimeSpan.FromDays(2));
    }

    private static string? BuscarUrlRecurso(XElement contenedor, string idRecurso) =>
        NormalizarUrlHttps(contenedor.Descendants()
            .Where(e => e.Name.LocalName == "resource"
                        && string.Equals((string?)e.Attribute("id"), idRecurso, StringComparison.OrdinalIgnoreCase))
            .Select(e => (string?)e.Attribute("url"))
            .FirstOrDefault());

    private static string? ExtraerAgenciaDeUrl(string? url)
    {
        if (string.IsNullOrWhiteSpace(url)) return null;
        // Formato típico: .../cycloneSurgeVM/1001355_JTWC/5/all_inpData.xml
        foreach (var seg in url.Split('/', StringSplitOptions.RemoveEmptyEntries))
        {
            var idx = seg.IndexOf('_');
            if (idx > 0 && idx < seg.Length - 1 && char.IsDigit(seg[0]))
                return seg[(idx + 1)..];
        }
        return null;
    }

    private static string? NormalizarUrlHttps(string? url)
    {
        if (string.IsNullOrWhiteSpace(url)) return null;
        var u = url.Trim();
        if (u.StartsWith("http://www.gdacs.org//", StringComparison.OrdinalIgnoreCase))
            return "https://www.gdacs.org/" + u["http://www.gdacs.org//".Length..];
        if (u.StartsWith("http://www.gdacs.org/", StringComparison.OrdinalIgnoreCase))
            return "https://www.gdacs.org/" + u["http://www.gdacs.org/".Length..];
        return u;
    }

    private static string? ElementoLocal(XElement padre, string nombreLocal) =>
        padre.Elements().FirstOrDefault(e => e.Name.LocalName == nombreLocal)?.Value.Trim();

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

    /// <summary>"09/12/2026 06:00:00" (dd/MM/yyyy UTC) en el GeoJSON estático de GDACS.</summary>
    internal static DateTimeOffset? FechaTrackGeoJson(string? s) =>
        DateTimeOffset.TryParseExact(s, ["dd/MM/yyyy HH:mm:ss", "d/M/yyyy HH:mm:ss"], CultureInfo.InvariantCulture,
            DateTimeStyles.AssumeUniversal, out var f) ? f : null;

    /// <summary>"2026-10-25T18:00:00" o formato RFC1123 (UTC).</summary>
    private static DateTimeOffset? FechaGdacs(string? s) =>
        DateTimeOffset.TryParse(s, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out var f) ? f : null;

    private static bool EsFalloTransitorio(Exception ex, CancellationToken ct) =>
        ex is HttpRequestException or JsonException or KeyNotFoundException or InvalidOperationException
            or System.Xml.XmlException
        || (ex is OperationCanceledException && !ct.IsCancellationRequested);

    private static string? Texto(JsonElement e, string campo) =>
        e.TryGetProperty(campo, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;

    private static double? NumeroTexto(string? s) =>
        double.TryParse(s, NumberStyles.Float, CultureInfo.InvariantCulture, out var d) ? d : null;

    private static double? Numero(JsonElement e, string campo)
    {
        if (!e.TryGetProperty(campo, out var v)) return null;
        if (v.ValueKind == JsonValueKind.Number) return v.GetDouble();
        return v.ValueKind == JsonValueKind.String
            && double.TryParse(v.GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var d) ? d : null;
    }
}

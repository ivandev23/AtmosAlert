using System.Collections.Concurrent;
using System.Globalization;
using System.Net;
using System.Text.Json;
using System.Text.RegularExpressions;
using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Entities;
using AtmosAlert.Domain.Services;
using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Infrastructure.Weather;

public sealed class NwsAlertProvider(
    HttpClient http,
    IServicioTraduccionAlertas? traductor = null) : IAlertProvider
{
    private static readonly ConcurrentDictionary<string, (double Lat, double Lon)> CoordenadasZonas =
        new(StringComparer.OrdinalIgnoreCase);

    private static readonly Regex RegexPrimerAnilloWkt = new(@"\(([^()]+)\)", RegexOptions.Compiled);
    private static readonly Regex RegexParWkt = new(@"(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)", RegexOptions.Compiled);

    public async Task<ResultadoAlertas> GetActiveAsync(GeoPoint point, CancellationToken ct)
    {
        var lat = point.Latitud.ToString("0.####", CultureInfo.InvariantCulture);
        var lon = point.Longitud.ToString("0.####", CultureInfo.InvariantCulture);

        using var resp = await EnviarConReintentoAsync($"alerts/active?point={lat},{lon}", ct);

        // El NWS responde 400/404 "out of bounds" para puntos fuera de su cobertura (EE. UU.).
        if (resp.StatusCode is HttpStatusCode.BadRequest or HttpStatusCode.NotFound)
            return ResultadoAlertas.SinCobertura();

        resp.EnsureSuccessStatusCode();

        await using var stream = await resp.Content.ReadAsStreamAsync(ct);
        using var doc = await JsonDocument.ParseAsync(stream, cancellationToken: ct);
        return await MapearAsync(doc.RootElement, traductor, ct: ct);
    }

    public async Task<ResultadoAlertas> GetDestacadasAsync(int maximo, CancellationToken ct)
    {
        var limite = Math.Clamp(maximo, 1, 25);
        using var resp = await EnviarConReintentoAsync(
            "alerts/active?status=actual&message_type=alert&region_type=land&severity=Extreme,Severe,Moderate",
            ct,
            accept: "application/ld+json");
        resp.EnsureSuccessStatusCode();

        await using var stream = await resp.Content.ReadAsStreamAsync(ct);
        using var doc = await JsonDocument.ParseAsync(stream, cancellationToken: ct);
        return await MapearDestacadasAsync(doc.RootElement, traductor, limite, ct);
    }

    private async Task<HttpResponseMessage> EnviarConReintentoAsync(
        string url,
        CancellationToken ct,
        string accept = "application/geo+json")
    {
        for (var intento = 0; ; intento++)
        {
            using var req = new HttpRequestMessage(HttpMethod.Get, url);
            req.Headers.Accept.ParseAdd(accept);
            try
            {
                var resp = await http.SendAsync(req, ct);
                if (intento == 0 && (int)resp.StatusCode >= 500)
                {
                    resp.Dispose();
                    await Task.Delay(120, ct);
                    continue;
                }
                return resp;
            }
            catch (Exception ex) when (intento == 0 && (ex is HttpRequestException || (ex is OperationCanceledException && !ct.IsCancellationRequested)))
            {
                await Task.Delay(120, ct);
            }
        }
    }

    public static ResultadoAlertas Mapear(JsonElement root, DateTimeOffset? respaldoExpira = null) =>
        MapearAsync(root, traductor: null, respaldoExpira, CancellationToken.None).GetAwaiter().GetResult();

    public static async Task<ResultadoAlertas> MapearAsync(
        JsonElement root,
        IServicioTraduccionAlertas? traductor,
        DateTimeOffset? respaldoExpira = null,
        CancellationToken ct = default)
    {
        if (!root.TryGetProperty("features", out var features) || features.ValueKind != JsonValueKind.Array)
            return ResultadoAlertas.Ok([]);

        var alertas = new List<AlertaClima>();
        foreach (var f in features.EnumerateArray())
        {
            if (!f.TryGetProperty("properties", out var p) || p.ValueKind != JsonValueKind.Object)
                continue;

            alertas.Add(await MapearElementoAsync(p, Texto(f, "id"), traductor, respaldoExpira, contenedorGeoJson: f, resolverZona: null, ct));
        }
        return ResultadoAlertas.Ok(alertas);
    }

    private Task<ResultadoAlertas> MapearDestacadasAsync(
        JsonElement root,
        IServicioTraduccionAlertas? traductor,
        int limite,
        CancellationToken ct) =>
        MapearDestacadasInternoAsync(root, traductor, limite, ObtenerCoordenadasZonaAsync, ct);

    private static async Task<ResultadoAlertas> MapearDestacadasInternoAsync(
        JsonElement root,
        IServicioTraduccionAlertas? traductor,
        int limite,
        Func<string, CancellationToken, Task<(double Lat, double Lon)?>> resolverZona,
        CancellationToken ct)
    {
        var candidatos = ExtraerElementosJson(root);
        if (candidatos.Count == 0)
            return ResultadoAlertas.Ok([]);

        var ahora = DateTimeOffset.UtcNow;
        var ordenados = candidatos
            .Where(c => !string.IsNullOrWhiteSpace(Texto(c.Props, "event")))
            .Where(c => (Fecha(c.Props, "ends") ?? Fecha(c.Props, "expires")) is not { } exp || exp > ahora)
            .OrderBy(c => PrioridadSeveridad(Texto(c.Props, "severity")))
            .ThenByDescending(c => (Fecha(c.Props, "effective") ?? Fecha(c.Props, "sent") ?? DateTimeOffset.MinValue).UtcTicks)
            .ToList();

        var seleccionados = SeleccionarConVariedad(ordenados, limite);
        if (seleccionados.Count == 0)
            return ResultadoAlertas.Ok([]);

        // Traducimos y geolocalizamos únicamente las alertas seleccionadas con concurrencia acotada.
        using var semaforo = new SemaphoreSlim(4);
        var tareas = seleccionados.Select(async item =>
        {
            await semaforo.WaitAsync(ct);
            try
            {
                return await MapearElementoAsync(
                    item.Props,
                    item.IdRespaldo,
                    traductor,
                    respaldoExpira: null,
                    contenedorGeoJson: item.Contenedor,
                    resolverZona: resolverZona,
                    ct);
            }
            finally
            {
                semaforo.Release();
            }
        });

        var traducidas = await Task.WhenAll(tareas);
        return ResultadoAlertas.Ok(traducidas);
    }

    private static List<(JsonElement Props, string? IdRespaldo, JsonElement? Contenedor)> ExtraerElementosJson(JsonElement root)
    {
        var lista = new List<(JsonElement, string?, JsonElement?)>();
        if (root.TryGetProperty("@graph", out var graph) && graph.ValueKind == JsonValueKind.Array)
        {
            foreach (var item in graph.EnumerateArray())
            {
                if (item.ValueKind == JsonValueKind.Object)
                    lista.Add((item, Texto(item, "@id"), null));
            }
            return lista;
        }

        if (root.TryGetProperty("features", out var features) && features.ValueKind == JsonValueKind.Array)
        {
            foreach (var f in features.EnumerateArray())
            {
                if (f.TryGetProperty("properties", out var p) && p.ValueKind == JsonValueKind.Object)
                    lista.Add((p, Texto(f, "id"), f));
            }
        }
        return lista;
    }

    private static List<(JsonElement Props, string? IdRespaldo, JsonElement? Contenedor)> SeleccionarConVariedad(
        List<(JsonElement Props, string? IdRespaldo, JsonElement? Contenedor)> ordenados,
        int limite)
    {
        var elegidos = new List<(JsonElement Props, string? IdRespaldo, JsonElement? Contenedor)>(limite);
        var idsVistos = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var eventosVistos = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        static string ClaveItem((JsonElement Props, string? IdRespaldo, JsonElement? Contenedor) item) =>
            Texto(item.Props, "id") ?? item.IdRespaldo ?? $"{Texto(item.Props, "event")}|{Texto(item.Props, "areaDesc")}";

        // Respeta el orden estricto de severidad (Extrema -> Severa -> Moderada); dentro de cada
        // nivel prioriza variedad de fenómenos antes de repetir el mismo evento.
        foreach (var grupo in ordenados.GroupBy(i => PrioridadSeveridad(Texto(i.Props, "severity"))))
        {
            if (elegidos.Count >= limite) break;
            var eventosEnNivel = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

            foreach (var item in grupo)
            {
                if (elegidos.Count >= limite) break;
                var clave = ClaveItem(item);
                var evento = Texto(item.Props, "event") ?? "";
                if (eventosEnNivel.Add(evento) && idsVistos.Add(clave))
                    elegidos.Add(item);
            }

            foreach (var item in grupo)
            {
                if (elegidos.Count >= limite) break;
                var clave = ClaveItem(item);
                if (idsVistos.Add(clave))
                    elegidos.Add(item);
            }
        }

        return elegidos;
    }

    private async Task<(double Lat, double Lon)?> ObtenerCoordenadasZonaAsync(string zonaUrl, CancellationToken ct)
    {
        if (CoordenadasZonas.TryGetValue(zonaUrl, out var enCache))
            return enCache;

        var ruta = RutaRelativaNws(zonaUrl);
        if (ruta is null)
            return null;

        try
        {
            using var resp = await EnviarConReintentoAsync(ruta, ct, accept: "application/geo+json");
            if (!resp.IsSuccessStatusCode)
                return null;

            await using var stream = await resp.Content.ReadAsStreamAsync(ct);
            using var doc = await JsonDocument.ParseAsync(stream, cancellationToken: ct);
            var centro = ExtraerCentroideDeGeometria(doc.RootElement);
            if (centro is { } coords)
                CoordenadasZonas[zonaUrl] = coords;
            return centro;
        }
        catch (Exception ex) when (ex is not OperationCanceledException || !ct.IsCancellationRequested)
        {
            return null;
        }
    }

    private static string? RutaRelativaNws(string url)
    {
        if (url.StartsWith("zones/", StringComparison.OrdinalIgnoreCase))
            return url;
        if (!Uri.TryCreate(url, UriKind.Absolute, out var uri))
            return null;
        if (!uri.Host.Equals("api.weather.gov", StringComparison.OrdinalIgnoreCase))
            return null;
        var path = uri.PathAndQuery.TrimStart('/');
        return path.StartsWith("zones/", StringComparison.OrdinalIgnoreCase) ? path : null;
    }

    private static async Task<(double Lat, double Lon)?> ResolverCoordenadasAsync(
        JsonElement p,
        JsonElement? contenedorGeoJson,
        Func<string, CancellationToken, Task<(double Lat, double Lon)?>>? resolverZona,
        CancellationToken ct)
    {
        var centro = ExtraerCentroideDeGeometria(p)
            ?? (contenedorGeoJson is { } geo ? ExtraerCentroideDeGeometria(geo) : null);
        if (centro is not null)
            return centro;

        if (resolverZona is null
            || !p.TryGetProperty("affectedZones", out var zonas)
            || zonas.ValueKind != JsonValueKind.Array)
            return null;

        foreach (var zona in zonas.EnumerateArray())
        {
            if (zona.ValueKind != JsonValueKind.String || zona.GetString() is not { } url)
                continue;
            if (RutaRelativaNws(url) is null)
                continue;
            var coords = await resolverZona(url, ct);
            if (coords is not null)
                return coords;
        }

        return null;
    }

    private static (double Lat, double Lon)? ExtraerCentroideDeGeometria(JsonElement elemento)
    {
        if (!elemento.TryGetProperty("geometry", out var geom))
            return null;

        if (geom.ValueKind == JsonValueKind.String && geom.GetString() is { } wkt)
            return ExtraerCentroideWkt(wkt);

        if (geom.ValueKind == JsonValueKind.Object)
            return ExtraerCentroideGeoJson(geom);

        return null;
    }

    private static (double Lat, double Lon)? ExtraerCentroideWkt(string wkt)
    {
        var anillo = RegexPrimerAnilloWkt.Match(wkt);
        if (!anillo.Success)
            return null;

        var sumaLat = 0d;
        var sumaLon = 0d;
        var total = 0;

        foreach (Match par in RegexParWkt.Matches(anillo.Groups[1].Value))
        {
            if (double.TryParse(par.Groups[1].Value, CultureInfo.InvariantCulture, out var lon)
                && double.TryParse(par.Groups[2].Value, CultureInfo.InvariantCulture, out var lat))
            {
                sumaLon += lon;
                sumaLat += lat;
                total++;
            }
        }

        return total > 0 ? (Math.Round(sumaLat / total, 4), Math.Round(sumaLon / total, 4)) : null;
    }

    private static (double Lat, double Lon)? ExtraerCentroideGeoJson(JsonElement geom)
    {
        if (!geom.TryGetProperty("coordinates", out var coords) || coords.ValueKind != JsonValueKind.Array)
            return null;

        var tipo = Texto(geom, "type");
        if (string.Equals(tipo, "Point", StringComparison.OrdinalIgnoreCase))
            return LeerParLonLat(coords);

        JsonElement anillo;
        if (string.Equals(tipo, "Polygon", StringComparison.OrdinalIgnoreCase))
        {
            if (coords.GetArrayLength() == 0) return null;
            anillo = coords[0];
        }
        else if (string.Equals(tipo, "MultiPolygon", StringComparison.OrdinalIgnoreCase))
        {
            if (coords.GetArrayLength() == 0 || coords[0].ValueKind != JsonValueKind.Array || coords[0].GetArrayLength() == 0)
                return null;
            anillo = coords[0][0];
        }
        else
        {
            return null;
        }

        if (anillo.ValueKind != JsonValueKind.Array)
            return null;

        var sumaLat = 0d;
        var sumaLon = 0d;
        var total = 0;
        foreach (var punto in anillo.EnumerateArray())
        {
            if (LeerParLonLat(punto) is { } p)
            {
                sumaLat += p.Lat;
                sumaLon += p.Lon;
                total++;
            }
        }

        return total > 0 ? (Math.Round(sumaLat / total, 4), Math.Round(sumaLon / total, 4)) : null;
    }

    private static (double Lat, double Lon)? LeerParLonLat(JsonElement par)
    {
        if (par.ValueKind != JsonValueKind.Array || par.GetArrayLength() < 2)
            return null;
        if (par[0].TryGetDouble(out var lon) && par[1].TryGetDouble(out var lat))
            return (lat, lon);
        return null;
    }

    private static int PrioridadSeveridad(string? severidad) =>
        severidad?.Trim().ToLowerInvariant() switch
        {
            "extreme" => 0,
            "severe" => 1,
            "moderate" => 2,
            "minor" => 3,
            _ => 4,
        };

    private static async Task<AlertaClima> MapearElementoAsync(
        JsonElement p,
        string? idRespaldo,
        IServicioTraduccionAlertas? traductor,
        DateTimeOffset? respaldoExpira,
        JsonElement? contenedorGeoJson,
        Func<string, CancellationToken, Task<(double Lat, double Lon)?>>? resolverZona,
        CancellationToken ct)
    {
        var idAlerta = Texto(p, "id") ?? idRespaldo ?? "";

        // effective marca cuando entra en vigor el aviso del NWS; onset puede apuntar horas
        // adelante al inicio físico del fenómeno (p. ej. tormenta invernal o viento mañana).
        var inicio = Fecha(p, "effective") ?? Fecha(p, "sent") ?? Fecha(p, "onset");
        var expira = Fecha(p, "ends") ?? Fecha(p, "expires")
                     ?? respaldoExpira ?? DateTimeOffset.UtcNow.AddDays(1); // sin fecha de fin: se conserva la alerta

        var eventoOriginal = Texto(p, "event");
        var titularOriginal = Texto(p, "headline");
        var descOriginal = Texto(p, "description");
        var instOriginal = Texto(p, "instruction");

        var info = TraductorAlertasNws.Traducir(eventoOriginal);
        var severidad = TraductorAlertasNws.TraducirSeveridad(Texto(p, "severity"));
        var urgencia = TraductorAlertasNws.TraducirUrgencia(Texto(p, "urgency"));
        var certeza = TraductorAlertasNws.TraducirCerteza(Texto(p, "certainty"));

        var falloTraduccion = false;
        var esAuto = false;

        var titular = TraductorAlertasNws.FormatearTitular(info.EventoEs, inicio, expira, titularOriginal, eventoOriginal);
        var descripcion = info.Significado;
        var recomendacion = info.ComoEvitarPeligro;

        if (traductor is not null)
        {
            if (!string.IsNullOrWhiteSpace(descOriginal))
            {
                var trDesc = await traductor.TraducirCampoAsync(idAlerta, "description", descOriginal, ct);
                descripcion = trDesc.Texto;
                esAuto |= trDesc.EsAutomatica;
                falloTraduccion |= trDesc.Fallo;
            }

            if (!string.IsNullOrWhiteSpace(instOriginal))
            {
                var trInst = await traductor.TraducirCampoAsync(idAlerta, "instruction", instOriginal, ct);
                recomendacion = trInst.Texto;
                esAuto |= trInst.EsAutomatica;
                falloTraduccion |= trInst.Fallo;
            }
        }
        else
        {
            if (!string.IsNullOrWhiteSpace(descOriginal))
                descripcion = NormalizadorAlertasNws.ConvertirUnidades(NormalizadorAlertasNws.NormalizarTexto(descOriginal));
            if (!string.IsNullOrWhiteSpace(instOriginal))
                recomendacion = NormalizadorAlertasNws.ConvertirUnidades(NormalizadorAlertasNws.NormalizarTexto(instOriginal));
        }

        var zonaHorariaRef = FormatearOffsetNws(inicio ?? expira);
        var coords = await ResolverCoordenadasAsync(p, contenedorGeoJson, resolverZona, ct);

        return new AlertaClima(
            info.EventoEs,
            severidad,
            titular,
            Texto(p, "areaDesc") ?? "",
            inicio,
            expira,
            info.Categoria,
            descripcion,
            recomendacion,
            idAlerta,
            info.Tipo,
            urgencia,
            certeza,
            eventoOriginal,
            titularOriginal,
            NormalizadorAlertasNws.NormalizarTexto(descOriginal),
            NormalizadorAlertasNws.NormalizarTexto(instOriginal),
            esAuto,
            falloTraduccion,
            zonaHorariaRef,
            coords?.Lat,
            coords?.Lon);
    }

    private static string FormatearOffsetNws(DateTimeOffset f)
    {
        var off = f.Offset;
        if (off == TimeSpan.Zero) return "UTC";
        var signo = off < TimeSpan.Zero ? "-" : "+";
        return $"UTC{signo}{off.Duration():hh\\:mm}";
    }

    private static string? Texto(JsonElement e, string campo) =>
        e.TryGetProperty(campo, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;

    private static DateTimeOffset? Fecha(JsonElement e, string campo) =>
        Texto(e, campo) is { } s && DateTimeOffset.TryParse(s, CultureInfo.InvariantCulture, out var d) ? d : null;
}

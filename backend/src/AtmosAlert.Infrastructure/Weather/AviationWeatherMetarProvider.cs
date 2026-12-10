using System.Globalization;
using System.Net;
using System.Text.Json;
using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Services;
using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Infrastructure.Weather;

/// <summary>
/// Observaciones meteorológicas en tiempo real desde estaciones aeronáuticas (METAR) de
/// NOAA Aviation Weather Center (público, sin clave y con cobertura mundial en aeropuertos).
/// </summary>
public sealed class AviationWeatherMetarProvider(HttpClient http, TimeProvider reloj) : IObservationProvider
{
    public const double RadioMaximoKm = 45.0;
    public static readonly TimeSpan VigenciaMaxima = TimeSpan.FromHours(2);

    public async Task<ResultadoObservacion> GetNearestAsync(GeoPoint point, CancellationToken ct)
    {
        var dLat = 0.45;
        var cosLat = Math.Max(0.2, Math.Cos(point.Latitud * Math.PI / 180.0));
        var dLon = Math.Min(5.0, 0.45 / cosLat);

        var sur = Math.Max(-90.0, point.Latitud - dLat).ToString("0.####", CultureInfo.InvariantCulture);
        var norte = Math.Min(90.0, point.Latitud + dLat).ToString("0.####", CultureInfo.InvariantCulture);
        var oeste = Math.Max(-180.0, point.Longitud - dLon).ToString("0.####", CultureInfo.InvariantCulture);
        var este = Math.Min(180.0, point.Longitud + dLon).ToString("0.####", CultureInfo.InvariantCulture);

        using var resp = await http.GetAsync(
            $"api/data/metar?bbox={sur},{oeste},{norte},{este}&format=json",
            ct);

        if (resp.StatusCode == HttpStatusCode.NoContent)
            return ResultadoObservacion.SinCobertura();

        resp.EnsureSuccessStatusCode();

        await using var stream = await resp.Content.ReadAsStreamAsync(ct);
        if (stream.CanSeek && stream.Length == 0)
            return ResultadoObservacion.SinCobertura();

        using var doc = await JsonDocument.ParseAsync(stream, cancellationToken: ct);
        return Mapear(doc.RootElement, point, reloj.GetUtcNow());
    }

    public static ResultadoObservacion Mapear(JsonElement root, GeoPoint objetivo, DateTimeOffset ahora)
    {
        if (root.ValueKind != JsonValueKind.Array || root.GetArrayLength() == 0)
            return ResultadoObservacion.SinCobertura();

        ObservacionActual? mejor = null;
        foreach (var item in root.EnumerateArray())
        {
            if (item.ValueKind != JsonValueKind.Object) continue;
            var obs = ParsearEstacion(item, objetivo, ahora);
            if (obs is null) continue;

            if (mejor is null
                || (obs.CodigoClima is not null && mejor.CodigoClima is null)
                || (obs.CodigoClima is not null == mejor.CodigoClima is not null && obs.DistanciaKm < mejor.DistanciaKm))
            {
                mejor = obs;
            }
        }

        return mejor is null ? ResultadoObservacion.SinCobertura() : ResultadoObservacion.Ok(mejor);
    }

    private static ObservacionActual? ParsearEstacion(JsonElement item, GeoPoint objetivo, DateTimeOffset ahora)
    {
        var id = Texto(item, "icaoId")?.Trim();
        var lat = Numero(item, "lat");
        var lon = Numero(item, "lon");
        var temp = Numero(item, "temp");
        var dewp = Numero(item, "dewp");
        var wspdKt = Numero(item, "wspd");
        var reportTime = Fecha(item, "reportTime");

        if (string.IsNullOrEmpty(id) || lat is null || lon is null || temp is null || dewp is null || wspdKt is null || reportTime is null)
            return null;

        var edad = ahora - reportTime.Value;
        if (edad > VigenciaMaxima || edad < TimeSpan.FromMinutes(-30))
            return null;

        var distancia = Math.Round(CondicionClima.DistanciaKm(objetivo, new GeoPoint(lat.Value, lon.Value)), 1);
        if (distancia > RadioMaximoKm)
            return null;

        var nombre = Texto(item, "name")?.Trim();
        var vientoKmh = Math.Round(Math.Max(0, wspdKt.Value) * 1.852, 1);
        var humedad = CondicionClima.HumedadRelativa(temp.Value, dewp.Value);
        var sensacion = CondicionClima.SensacionTermica(temp.Value, humedad, vientoKmh);
        var capas = CapasNubes(item);
        var codigo = CondicionClima.CodigoDesdeMetar(Texto(item, "wxString"), capas, Texto(item, "rawOb"));

        return new ObservacionActual(
            id,
            string.IsNullOrEmpty(nombre) ? id : nombre,
            distancia,
            reportTime.Value,
            Math.Round(temp.Value, 1),
            sensacion,
            humedad,
            vientoKmh,
            codigo);
    }

    private static List<string>? CapasNubes(JsonElement item)
    {
        if (!item.TryGetProperty("clouds", out var arr) || arr.ValueKind != JsonValueKind.Array)
            return null;
        var lista = new List<string>(arr.GetArrayLength());
        foreach (var c in arr.EnumerateArray())
        {
            if (c.ValueKind == JsonValueKind.Object && Texto(c, "cover") is { } cov)
                lista.Add(cov);
        }
        return lista;
    }

    private static string? Texto(JsonElement e, string campo) =>
        e.TryGetProperty(campo, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;

    private static double? Numero(JsonElement e, string campo) =>
        e.TryGetProperty(campo, out var v) && v.ValueKind == JsonValueKind.Number ? v.GetDouble() : null;

    private static DateTimeOffset? Fecha(JsonElement e, string campo) =>
        Texto(e, campo) is { } s && DateTimeOffset.TryParse(s, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out var dt)
            ? dt
            : null;
}

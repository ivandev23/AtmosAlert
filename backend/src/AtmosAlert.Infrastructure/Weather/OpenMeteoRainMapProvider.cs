using System.Globalization;
using System.Text.Json;
using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Infrastructure.Weather;

/// <summary>Precipitación actual de Open-Meteo para varios puntos en una sola petición.</summary>
public sealed class OpenMeteoRainMapProvider(HttpClient http) : IRainMapProvider
{
    private const string Current = "precipitation,precipitation_probability";

    public async Task<IReadOnlyList<LluviaPunto>> GetCurrentRainAsync(
        IReadOnlyList<GeoPoint> puntos, CancellationToken ct)
    {
        if (puntos.Count == 0) return [];

        var lats = string.Join(',', puntos.Select(p => p.Latitud.ToString(CultureInfo.InvariantCulture)));
        var lons = string.Join(',', puntos.Select(p => p.Longitud.ToString(CultureInfo.InvariantCulture)));
        var url = $"v1/forecast?latitude={lats}&longitude={lons}&current={Current}&timeformat=unixtime";

        using var resp = await http.GetAsync(url, ct);
        resp.EnsureSuccessStatusCode();
        await using var stream = await resp.Content.ReadAsStreamAsync(ct);
        using var doc = await JsonDocument.ParseAsync(stream, cancellationToken: ct);

        return Mapear(doc.RootElement, puntos);
    }

    public static IReadOnlyList<LluviaPunto> Mapear(JsonElement root, IReadOnlyList<GeoPoint> puntos)
    {
        // Con un solo punto Open-Meteo devuelve un objeto; con varios, un arreglo en el mismo orden.
        var items = root.ValueKind == JsonValueKind.Array ? root.EnumerateArray().ToList() : [root];
        if (items.Count != puntos.Count)
            throw new JsonException($"Open-Meteo devolvió {items.Count} puntos y se pidieron {puntos.Count}.");

        var lista = new List<LluviaPunto>(puntos.Count);
        for (var i = 0; i < items.Count; i++)
        {
            var c = items[i].GetProperty("current");
            var precip = Num(c, "precipitation");
            if (precip is null) continue;

            // Open-Meteo suele reportar current.precipitation acumulado en intervalos de 900 s (15 min):
            // se normaliza a tasa horaria (mm/h) para comparar con los umbrales de intensidad.
            var intervalo = Num(c, "interval") is > 0 and var s ? s : 3600.0;
            var mmh = Math.Round(precip.Value * (3600.0 / intervalo), 2);
            var prob = Math.Clamp(Num(c, "precipitation_probability") ?? 0, 0, 100);
            var hora = DateTimeOffset.FromUnixTimeSeconds(c.GetProperty("time").GetInt64());

            lista.Add(new LluviaPunto(puntos[i], mmh, prob, hora));
        }
        return lista;
    }

    private static double? Num(JsonElement e, string campo) =>
        e.TryGetProperty(campo, out var v) && v.ValueKind == JsonValueKind.Number ? v.GetDouble() : null;
}

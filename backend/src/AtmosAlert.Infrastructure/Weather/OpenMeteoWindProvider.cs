using System.Globalization;
using System.Text.Json;
using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Infrastructure.Weather;

/// <summary>Viento actual de Open-Meteo para varios puntos en una sola petición.</summary>
public sealed class OpenMeteoWindProvider(HttpClient http) : IWindProvider
{
    private const string Current = "wind_speed_10m,wind_direction_10m,wind_gusts_10m";

    public async Task<IReadOnlyList<VientoPunto>> GetCurrentWindAsync(IReadOnlyList<GeoPoint> puntos, CancellationToken ct)
    {
        if (puntos.Count == 0) return [];

        var lats = string.Join(',', puntos.Select(p => p.Latitud.ToString(CultureInfo.InvariantCulture)));
        var lons = string.Join(',', puntos.Select(p => p.Longitud.ToString(CultureInfo.InvariantCulture)));
        var url = $"v1/forecast?latitude={lats}&longitude={lons}&current={Current}&wind_speed_unit=kmh&timeformat=unixtime";

        using var resp = await http.GetAsync(url, ct);
        resp.EnsureSuccessStatusCode();
        await using var stream = await resp.Content.ReadAsStreamAsync(ct);
        using var doc = await JsonDocument.ParseAsync(stream, cancellationToken: ct);

        // Con un solo punto Open-Meteo devuelve un objeto; con varios, un arreglo en el mismo orden.
        var root = doc.RootElement;
        var items = root.ValueKind == JsonValueKind.Array ? root.EnumerateArray().ToList() : [root];
        if (items.Count != puntos.Count)
            throw new JsonException($"Open-Meteo devolvió {items.Count} puntos y se pidieron {puntos.Count}.");

        var lista = new List<VientoPunto>(puntos.Count);
        for (var i = 0; i < items.Count; i++)
        {
            var c = items[i].GetProperty("current");
            var vel = Num(c, "wind_speed_10m");
            var dir = Num(c, "wind_direction_10m");
            if (vel is null || dir is null) continue;

            lista.Add(new VientoPunto(
                puntos[i],
                vel.Value,
                dir.Value,
                Num(c, "wind_gusts_10m"),
                DateTimeOffset.FromUnixTimeSeconds(c.GetProperty("time").GetInt64())));
        }
        return lista;
    }

    private static double? Num(JsonElement e, string campo) =>
        e.TryGetProperty(campo, out var v) && v.ValueKind == JsonValueKind.Number ? v.GetDouble() : null;
}

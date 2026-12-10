using System.Globalization;
using System.Text.Json;
using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Infrastructure.Weather;

/// <summary>Geocodificación inversa con OpenStreetMap Nominatim.</summary>
public sealed class NominatimReverseGeocodingProvider(HttpClient http) : IReverseGeocodingProvider
{
    public async Task<LugarReverso?> BuscarPorCoordenadasAsync(GeoPoint punto, CancellationToken ct)
    {
        var lat = punto.Latitud.ToString("0.####", CultureInfo.InvariantCulture);
        var lon = punto.Longitud.ToString("0.####", CultureInfo.InvariantCulture);
        var url = $"reverse?format=jsonv2&lat={lat}&lon={lon}&accept-language=es&zoom=10";

        using var resp = await http.GetAsync(url, ct);
        resp.EnsureSuccessStatusCode();
        await using var stream = await resp.Content.ReadAsStreamAsync(ct);
        using var doc = await JsonDocument.ParseAsync(stream, cancellationToken: ct);
        return Mapear(doc.RootElement);
    }

    public static LugarReverso? Mapear(JsonElement root)
    {
        // Nominatim devuelve {"error":"Unable to geocode"} en océanos o zonas sin registro.
        if (root.TryGetProperty("error", out _)) return null;
        if (!root.TryGetProperty("address", out var addr) || addr.ValueKind != JsonValueKind.Object)
            return null;

        var ciudad = Texto(addr, "city")
            ?? Texto(addr, "town")
            ?? Texto(addr, "village")
            ?? Texto(addr, "municipality")
            ?? Texto(addr, "hamlet")
            ?? Texto(addr, "county")
            ?? Texto(root, "name");

        if (ciudad is not null)
        {
            if (ciudad.StartsWith("Perímetro Urbano ", StringComparison.OrdinalIgnoreCase)
                && Texto(addr, "county") is { Length: > 0 } municipio)
            {
                ciudad = municipio;
            }
            if (ciudad.EndsWith(" ciudad", StringComparison.OrdinalIgnoreCase) && ciudad.Length > 7)
            {
                ciudad = ciudad[..^7].Trim();
            }
        }

        var region = Texto(addr, "state") ?? Texto(addr, "region") ?? "";
        var pais = Texto(addr, "country") ?? "";
        var codigoPais = (Texto(addr, "country_code") ?? "").ToUpperInvariant();

        var nombre = !string.IsNullOrWhiteSpace(ciudad)
            ? ciudad
            : !string.IsNullOrWhiteSpace(region) ? region : pais;

        if (string.IsNullOrWhiteSpace(nombre)) return null;
        return new LugarReverso(nombre, region, pais, codigoPais);
    }

    private static string? Texto(JsonElement e, string campo) =>
        e.TryGetProperty(campo, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;
}

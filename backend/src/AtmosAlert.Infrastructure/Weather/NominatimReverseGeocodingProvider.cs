using System.Globalization;
using System.Text.Json;
using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Infrastructure.Weather;

/// <summary>Geocodificación inversa con OpenStreetMap Nominatim.</summary>
public sealed class NominatimReverseGeocodingProvider(HttpClient http) : IReverseGeocodingProvider
{
    private static readonly string[] CamposBarrio =
        ["neighbourhood", "quarter", "residential", "suburb", "borough", "city_district"];

    private static readonly HashSet<string> TiposBarrio = new(CamposBarrio, StringComparer.OrdinalIgnoreCase);

    public async Task<LugarReverso?> BuscarPorCoordenadasAsync(GeoPoint punto, CancellationToken ct)
    {
        var lat = punto.Latitud.ToString("0.####", CultureInfo.InvariantCulture);
        var lon = punto.Longitud.ToString("0.####", CultureInfo.InvariantCulture);
        var url = $"reverse?format=jsonv2&lat={lat}&lon={lon}&accept-language=es&zoom=15";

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

        var ciudad = ExtraerCiudad(addr) ?? Texto(root, "name");
        var barrio = ExtraerBarrio(root, addr, ciudad);
        var region = ExtraerEstado(addr);
        var pais = Texto(addr, "country") ?? "";
        var codigoPais = (Texto(addr, "country_code") ?? "").ToUpperInvariant();

        string? nombre;
        if (!string.IsNullOrWhiteSpace(barrio) && !string.IsNullOrWhiteSpace(ciudad)
            && !barrio.Equals(ciudad, StringComparison.OrdinalIgnoreCase))
        {
            nombre = $"{barrio}, {ciudad}";
        }
        else
        {
            nombre = !string.IsNullOrWhiteSpace(ciudad)
                ? ciudad
                : !string.IsNullOrWhiteSpace(barrio)
                    ? barrio
                    : !string.IsNullOrWhiteSpace(region) ? region : pais;
        }

        if (string.IsNullOrWhiteSpace(nombre)) return null;
        return new LugarReverso(nombre, region, pais, codigoPais);
    }

    internal static string? ExtraerCiudad(JsonElement addr)
    {
        var ciudad = Texto(addr, "city")
            ?? Texto(addr, "town")
            ?? Texto(addr, "village")
            ?? Texto(addr, "municipality")
            ?? Texto(addr, "hamlet")
            ?? Texto(addr, "county");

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

        return ciudad;
    }

    internal static string? ExtraerBarrio(JsonElement root, JsonElement addr, string? ciudad)
    {
        var tipo = Texto(root, "addresstype");
        if (tipo is not null && TiposBarrio.Contains(tipo) && Texto(root, "name") is { Length: > 0 } nombreRaiz)
        {
            if (!EsIgualACiudadOEstado(nombreRaiz, ciudad, addr))
                return nombreRaiz;
        }

        foreach (var campo in CamposBarrio)
        {
            var valor = Texto(addr, campo);
            if (!string.IsNullOrWhiteSpace(valor) && !EsIgualACiudadOEstado(valor, ciudad, addr))
                return valor;
        }

        return null;
    }

    internal static string ExtraerEstado(JsonElement addr) =>
        Texto(addr, "state") ?? Texto(addr, "region") ?? "";

    private static bool EsIgualACiudadOEstado(string valor, string? ciudad, JsonElement addr)
    {
        if (valor.StartsWith("Perímetro Urbano ", StringComparison.OrdinalIgnoreCase)) return true;
        if (!string.IsNullOrWhiteSpace(ciudad) && valor.Equals(ciudad, StringComparison.OrdinalIgnoreCase)) return true;
        var estado = ExtraerEstado(addr);
        return !string.IsNullOrWhiteSpace(estado) && valor.Equals(estado, StringComparison.OrdinalIgnoreCase);
    }

    internal static string? Texto(JsonElement e, string campo) =>
        e.TryGetProperty(campo, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;
}

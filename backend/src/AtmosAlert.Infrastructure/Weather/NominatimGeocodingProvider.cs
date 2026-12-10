using System.Globalization;
using System.Text.Json;
using AtmosAlert.Application.Ports;

namespace AtmosAlert.Infrastructure.Weather;

/// <summary>
/// Búsqueda de lugares y barrios con OpenStreetMap Nominatim.
/// Complementa a Open-Meteo cuando se buscan barrios urbanos o localidades no indexadas en GeoNames.
/// </summary>
public sealed class NominatimGeocodingProvider(HttpClient http) : IGeocodingProvider
{
    public async Task<IReadOnlyList<LugarEncontrado>> BuscarAsync(
        string consulta,
        string? codigoPais,
        int limite,
        CancellationToken ct)
    {
        var count = Math.Clamp(limite, 1, 20);
        var url = $"search?format=jsonv2&q={Uri.EscapeDataString(consulta.Trim())}&addressdetails=1&accept-language=es&limit={count}";
        if (!string.IsNullOrWhiteSpace(codigoPais))
            url += $"&countrycodes={Uri.EscapeDataString(codigoPais.Trim().ToLowerInvariant())}";

        using var resp = await http.GetAsync(url, ct);
        resp.EnsureSuccessStatusCode();
        await using var stream = await resp.Content.ReadAsStreamAsync(ct);
        using var doc = await JsonDocument.ParseAsync(stream, cancellationToken: ct);
        return Mapear(doc.RootElement, count);
    }

    public static IReadOnlyList<LugarEncontrado> Mapear(JsonElement root, int maxResultados)
    {
        if (root.ValueKind != JsonValueKind.Array)
            return [];

        var lista = new List<LugarEncontrado>(Math.Min(maxResultados, root.GetArrayLength()));
        foreach (var item in root.EnumerateArray())
        {
            if (lista.Count >= maxResultados) break;
            if (!EsLugarGeografico(item)) continue;

            if (!TryDouble(item, "lat", out var lat) || !TryDouble(item, "lon", out var lon))
                continue;

            var tieneAddr = item.TryGetProperty("address", out var addr) && addr.ValueKind == JsonValueKind.Object;
            var ciudad = tieneAddr ? NominatimReverseGeocodingProvider.ExtraerCiudad(addr) : null;
            var barrio = tieneAddr ? NominatimReverseGeocodingProvider.ExtraerBarrio(item, addr, ciudad) : null;
            var nombre = NominatimReverseGeocodingProvider.Texto(item, "name") ?? barrio ?? ciudad;
            if (string.IsNullOrWhiteSpace(nombre)) continue;

            var estado = tieneAddr ? NominatimReverseGeocodingProvider.ExtraerEstado(addr) : "";
            var region = FormatearRegionBusqueda(nombre, ciudad, estado);
            var pais = tieneAddr ? NominatimReverseGeocodingProvider.Texto(addr, "country") ?? "" : "";
            var codigoPais = tieneAddr
                ? (NominatimReverseGeocodingProvider.Texto(addr, "country_code") ?? "").ToUpperInvariant()
                : "";

            var candidato = new LugarEncontrado(nombre, region, pais, codigoPais, lat, lon, "UTC");
            if (EsDuplicadoCercano(lista, candidato)) continue;
            lista.Add(candidato);
        }

        return lista;
    }

    private static bool EsLugarGeografico(JsonElement item)
    {
        var categoria = NominatimReverseGeocodingProvider.Texto(item, "category") ?? "";
        var tipo = NominatimReverseGeocodingProvider.Texto(item, "addresstype")
            ?? NominatimReverseGeocodingProvider.Texto(item, "type")
            ?? "";

        if (categoria.Equals("place", StringComparison.OrdinalIgnoreCase)
            || categoria.Equals("boundary", StringComparison.OrdinalIgnoreCase))
            return true;

        return categoria.Equals("landuse", StringComparison.OrdinalIgnoreCase)
            && tipo.Equals("residential", StringComparison.OrdinalIgnoreCase);
    }

    private static string FormatearRegionBusqueda(string nombre, string? ciudad, string estado)
    {
        var partes = new List<string>(2);
        if (!string.IsNullOrWhiteSpace(ciudad)
            && !ciudad.Equals(nombre, StringComparison.OrdinalIgnoreCase)
            && !ciudad.Equals(estado, StringComparison.OrdinalIgnoreCase))
            partes.Add(ciudad);

        if (!string.IsNullOrWhiteSpace(estado))
            partes.Add(estado);

        return string.Join(", ", partes);
    }

    internal static bool EsDuplicadoCercano(IReadOnlyList<LugarEncontrado> existentes, LugarEncontrado candidato) =>
        existentes.Any(e =>
            Math.Abs(e.Latitud - candidato.Latitud) < 0.03
            && Math.Abs(e.Longitud - candidato.Longitud) < 0.03
            && (e.Nombre.Equals(candidato.Nombre, StringComparison.OrdinalIgnoreCase)
                || e.Nombre.Contains(candidato.Nombre, StringComparison.OrdinalIgnoreCase)
                || candidato.Nombre.Contains(e.Nombre, StringComparison.OrdinalIgnoreCase)));

    private static bool TryDouble(JsonElement e, string campo, out double valor)
    {
        valor = 0;
        if (!e.TryGetProperty(campo, out var prop)) return false;
        if (prop.ValueKind == JsonValueKind.Number) return prop.TryGetDouble(out valor);
        return prop.ValueKind == JsonValueKind.String
            && double.TryParse(prop.GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out valor);
    }
}

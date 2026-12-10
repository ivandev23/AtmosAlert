using System.Text.Json;
using AtmosAlert.Application.Ports;

namespace AtmosAlert.Infrastructure.Weather;

/// <summary>Búsqueda de lugares con la API de geocodificación de Open-Meteo.</summary>
public sealed class OpenMeteoGeocodingProvider(HttpClient http) : IGeocodingProvider
{
    private const string Idioma = "es";

    public async Task<IReadOnlyList<LugarEncontrado>> BuscarAsync(
        string consulta,
        string? codigoPais,
        int limite,
        CancellationToken ct)
    {
        var count = Math.Clamp(limite, 1, 100);
        var url = $"v1/search?name={Uri.EscapeDataString(consulta.Trim())}&count={count}&language={Idioma}";
        if (!string.IsNullOrWhiteSpace(codigoPais))
            url += $"&countryCode={Uri.EscapeDataString(codigoPais.Trim().ToUpperInvariant())}";

        using var resp = await http.GetAsync(url, ct);
        resp.EnsureSuccessStatusCode();
        await using var stream = await resp.Content.ReadAsStreamAsync(ct);
        using var doc = await JsonDocument.ParseAsync(stream, cancellationToken: ct);

        return Mapear(doc.RootElement, count);
    }

    public static IReadOnlyList<LugarEncontrado> Mapear(JsonElement root, int maxResultados)
    {
        if (root.TryGetProperty("error", out var err) && err.ValueKind == JsonValueKind.True)
            throw new HttpRequestException(Texto(root, "reason") ?? "Open-Meteo rechazó la búsqueda de lugares.");

        // Cuando no hay coincidencias Open-Meteo omite la propiedad "results".
        if (!root.TryGetProperty("results", out var results) || results.ValueKind != JsonValueKind.Array)
            return [];

        var lista = new List<LugarEncontrado>(Math.Min(maxResultados, results.GetArrayLength()));
        foreach (var item in results.EnumerateArray())
        {
            if (lista.Count >= maxResultados) break;

            var nombre = Texto(item, "name");
            var lat = Numero(item, "latitude");
            var lon = Numero(item, "longitude");
            if (string.IsNullOrWhiteSpace(nombre) || lat is null || lon is null) continue;

            var admin1 = Texto(item, "admin1") ?? "";
            var admin2 = Texto(item, "admin2");
            var region = !string.IsNullOrWhiteSpace(admin2)
                && !admin2.Equals(nombre, StringComparison.OrdinalIgnoreCase)
                && !admin2.Equals(admin1, StringComparison.OrdinalIgnoreCase)
                ? (string.IsNullOrWhiteSpace(admin1) ? admin2 : $"{admin2}, {admin1}")
                : admin1;

            lista.Add(new LugarEncontrado(
                nombre,
                region,
                Texto(item, "country") ?? "",
                (Texto(item, "country_code") ?? "").ToUpperInvariant(),
                lat.Value,
                lon.Value,
                Texto(item, "timezone") ?? "UTC"));
        }
        return lista;
    }

    private static string? Texto(JsonElement e, string campo) =>
        e.TryGetProperty(campo, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;

    private static double? Numero(JsonElement e, string campo) =>
        e.TryGetProperty(campo, out var v) && v.ValueKind == JsonValueKind.Number ? v.GetDouble() : null;
}

using AtmosAlert.Application.Ports;

namespace AtmosAlert.Infrastructure.Weather;

/// <summary>
/// Consulta primero Open-Meteo (fuente principal con zonas horarias) y complementa con
/// Nominatim cuando hay pocos o ningún resultado, permitiendo encontrar barrios urbanos.
/// </summary>
public sealed class CompositeGeocodingProvider(
    IGeocodingProvider principal,
    IGeocodingProvider complemento) : IGeocodingProvider
{
    private const int UmbralComplemento = 5;

    public async Task<IReadOnlyList<LugarEncontrado>> BuscarAsync(
        string consulta,
        string? codigoPais,
        int limite,
        CancellationToken ct)
    {
        var resultados = await principal.BuscarAsync(consulta, codigoPais, limite, ct);
        if (resultados.Count >= Math.Min(limite, UmbralComplemento))
            return resultados;

        IReadOnlyList<LugarEncontrado> extra;
        try
        {
            extra = await complemento.BuscarAsync(consulta, codigoPais, limite, ct);
        }
        catch when (resultados.Count > 0)
        {
            // Si Open-Meteo ya devolvió coincidencias válidas y solo falló el complemento,
            // se conservan los resultados principales. Si Open-Meteo no encontró nada, el fallo sube claro.
            return resultados;
        }

        if (extra.Count == 0) return resultados;

        var combinados = new List<LugarEncontrado>(resultados);
        foreach (var lugar in extra)
        {
            if (combinados.Count >= limite) break;
            if (NominatimGeocodingProvider.EsDuplicadoCercano(combinados, lugar)) continue;
            combinados.Add(lugar);
        }
        return combinados;
    }
}

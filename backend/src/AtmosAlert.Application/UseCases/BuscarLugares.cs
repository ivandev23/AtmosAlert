using AtmosAlert.Application.Ports;

namespace AtmosAlert.Application.UseCases;

public sealed class BuscarLugares(IGeocodingProvider geocoding)
{
    public const int MinimoConsulta = 2;
    public const int MaximoConsulta = 80;
    public const int MaximoResultados = 10;
    private const int LimiteFiltroMultiple = 100;

    public async Task<IReadOnlyList<LugarEncontrado>> EjecutarAsync(
        string consulta,
        IReadOnlyList<string> codigosPais,
        CancellationToken ct)
    {
        var limpia = consulta.Trim();
        if (limpia.Length < MinimoConsulta || limpia.Length > MaximoConsulta)
            throw new ArgumentOutOfRangeException(nameof(consulta),
                $"La consulta debe tener entre {MinimoConsulta} y {MaximoConsulta} caracteres.");

        if (codigosPais.Count == 1)
        {
            var r = await geocoding.BuscarAsync(limpia, codigosPais[0], MaximoResultados, ct);
            return r.Take(MaximoResultados).ToList();
        }

        if (codigosPais.Count > 1)
        {
            // Open-Meteo solo acepta un código ISO en countryCode; para filtros regionales
            // se piden hasta 100 coincidencias y se filtran en memoria.
            var permitidos = new HashSet<string>(codigosPais, StringComparer.OrdinalIgnoreCase);
            var todos = await geocoding.BuscarAsync(limpia, null, LimiteFiltroMultiple, ct);
            return todos
                .Where(l => permitidos.Contains(l.CodigoPais))
                .Take(MaximoResultados)
                .ToList();
        }

        var globales = await geocoding.BuscarAsync(limpia, null, MaximoResultados, ct);
        return globales.Take(MaximoResultados).ToList();
    }
}

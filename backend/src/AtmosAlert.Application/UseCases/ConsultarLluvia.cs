using System.Globalization;
using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Application.UseCases;

public sealed record ResumenLluvia(
    string ZonaHoraria,
    string ActualizadoLocal,
    double ProbabilidadActualPct,
    double PrecipitacionActualMm,
    IReadOnlyList<PronosticoHorario> Horas,
    IReadOnlyList<PronosticoDiario> Dias);

public sealed class ConsultarLluvia(IWeatherProvider clima)
{
    public const int HorasProximas = 48;

    public async Task<ResumenLluvia> EjecutarAsync(GeoPoint punto, CancellationToken ct)
    {
        var pronostico = await clima.GetForecastAsync(punto, ConsultarPronostico.Dias, ct);
        var todasHoras = pronostico.Horas ?? [];
        var proximas = FiltrarProximasHoras(todasHoras, pronostico.Actual.ActualizadoLocal, HorasProximas);

        var probActual = pronostico.Actual.ProbabilidadLluviaPct;
        if (probActual <= 0 && proximas.Count > 0 && proximas[0].ProbabilidadLluviaPct > 0)
            probActual = proximas[0].ProbabilidadLluviaPct;

        return new ResumenLluvia(
            pronostico.ZonaHoraria,
            pronostico.Actual.ActualizadoLocal,
            probActual,
            pronostico.Actual.PrecipitacionMm,
            proximas,
            pronostico.Dias);
    }

    public static IReadOnlyList<PronosticoHorario> FiltrarProximasHoras(
        IReadOnlyList<PronosticoHorario> horas,
        string actualizadoLocal,
        int limite)
    {
        if (horas.Count == 0 || limite <= 0) return [];

        if (DateTime.TryParse(actualizadoLocal, CultureInfo.InvariantCulture, DateTimeStyles.None, out var actual))
        {
            var inicioHoraActual = new DateTime(actual.Year, actual.Month, actual.Day, actual.Hour, 0, 0);
            var filtradas = new List<PronosticoHorario>(Math.Min(limite, horas.Count));
            foreach (var h in horas)
            {
                if (DateTime.TryParse(h.HoraLocal, CultureInfo.InvariantCulture, DateTimeStyles.None, out var dt)
                    && dt >= inicioHoraActual)
                {
                    filtradas.Add(h);
                    if (filtradas.Count >= limite) break;
                }
            }
            if (filtradas.Count > 0) return filtradas;
        }

        return horas.Take(limite).ToList();
    }
}

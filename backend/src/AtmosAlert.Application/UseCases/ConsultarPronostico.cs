using System.Globalization;
using System.Text.Json;
using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.ValueObjects;
using Microsoft.Extensions.Logging;

namespace AtmosAlert.Application.UseCases;

public sealed class ConsultarPronostico(
    IWeatherProvider clima,
    IObservationProvider? observaciones = null,
    ILogger<ConsultarPronostico>? log = null)
{
    public const int Dias = 7;

    public async Task<Pronostico> EjecutarAsync(GeoPoint punto, CancellationToken ct)
    {
        var pronosticoTarea = clima.GetForecastAsync(punto, Dias, ct);
        if (observaciones is null)
            return await pronosticoTarea;

        var obsTarea = ConsultarEstacionAsync(punto, ct);
        var pronostico = await pronosticoTarea;
        var obs = await obsTarea;

        if (obs.Estado == EstadoObservacion.Real && obs.Observacion is { } real)
        {
            var horaLocal = HoraEnZona(real.ReportadoUtc, pronostico.ZonaHoraria, pronostico.Actual.ActualizadoLocal);
            var actual = pronostico.Actual with
            {
                ActualizadoLocal = horaLocal,
                TemperaturaC = real.TemperaturaC,
                SensacionC = real.SensacionC,
                HumedadPct = real.HumedadPct,
                VientoKmh = real.VientoKmh,
                CodigoClima = real.CodigoClima ?? pronostico.Actual.CodigoClima,
            };
            return pronostico with
            {
                Actual = actual,
                FuenteActual = new FuenteObservacion(
                    EstadoObservacion.Real, real.EstacionId, real.EstacionNombre, real.DistanciaKm),
            };
        }

        return pronostico with { FuenteActual = new FuenteObservacion(obs.Estado) };
    }

    private async Task<ResultadoObservacion> ConsultarEstacionAsync(GeoPoint punto, CancellationToken ct)
    {
        try
        {
            return await observaciones!.GetNearestAsync(punto, ct);
        }
        catch (Exception ex) when (ex is HttpRequestException or JsonException
                                   || (ex is OperationCanceledException && !ct.IsCancellationRequested))
        {
            log?.LogWarning(ex, "No se pudo consultar la estación METAR cercana; se muestra estimación Open-Meteo");
            return ResultadoObservacion.NoDisponible(ex.Message);
        }
    }

    private static string HoraEnZona(DateTimeOffset utc, string zonaHoraria, string respaldoLocal)
    {
        if (TimeZoneInfo.TryFindSystemTimeZoneById(zonaHoraria, out var tz))
            return TimeZoneInfo.ConvertTime(utc, tz).ToString("yyyy-MM-ddTHH:mm", CultureInfo.InvariantCulture);
        return respaldoLocal;
    }
}

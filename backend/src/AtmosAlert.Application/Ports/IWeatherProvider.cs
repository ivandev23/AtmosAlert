using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Application.Ports;

public record PronosticoHorario(
    string HoraLocal, double ProbabilidadLluviaPct, double PrecipitacionMm);

public record PronosticoDiario(
    DateOnly Fecha, int CodigoClima, double TemperaturaMinC, double TemperaturaMaxC,
    double ProbabilidadLluviaPct, double VientoKmh, double Uv, double PrecipitacionMm = 0);

public record ClimaActual(
    string ActualizadoLocal, double TemperaturaC, double SensacionC,
    double HumedadPct, double VientoKmh, int CodigoClima,
    double PrecipitacionMm = 0, double ProbabilidadLluviaPct = 0);

public record Pronostico(
    string ZonaHoraria, ClimaActual Actual, IReadOnlyList<PronosticoDiario> Dias,
    IReadOnlyList<PronosticoHorario>? Horas = null,
    FuenteObservacion? FuenteActual = null);

public interface IWeatherProvider
{
    Task<Pronostico> GetForecastAsync(GeoPoint point, int dias, CancellationToken ct);
}

using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Application.Ports;

public record PronosticoDiario(
    DateOnly Fecha, int CodigoClima, double TemperaturaMinC, double TemperaturaMaxC,
    double ProbabilidadLluviaPct, double VientoKmh, double Uv);

public record ClimaActual(
    string ActualizadoLocal, double TemperaturaC, double SensacionC,
    double HumedadPct, double VientoKmh, int CodigoClima);

public record Pronostico(string ZonaHoraria, ClimaActual Actual, IReadOnlyList<PronosticoDiario> Dias);

public interface IWeatherProvider
{
    Task<Pronostico> GetForecastAsync(GeoPoint point, int dias, CancellationToken ct);
}

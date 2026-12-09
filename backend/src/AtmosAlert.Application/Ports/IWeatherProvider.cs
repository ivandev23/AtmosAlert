using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Application.Ports;

public record PronosticoDiario(
    DateOnly Fecha, double TemperaturaMinC, double TemperaturaMaxC,
    double ProbabilidadLluviaPct, double VientoKmh, double Uv);

public interface IWeatherProvider
{
    Task<IReadOnlyList<PronosticoDiario>> GetForecastAsync(GeoPoint point, int dias, CancellationToken ct);
}

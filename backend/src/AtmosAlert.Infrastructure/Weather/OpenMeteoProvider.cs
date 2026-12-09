using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Infrastructure.Weather;

public sealed class OpenMeteoProvider(HttpClient http) : IWeatherProvider
{
    // TODO: llamar a v1/forecast y mapear la respuesta.
    public Task<IReadOnlyList<PronosticoDiario>> GetForecastAsync(GeoPoint point, int dias, CancellationToken ct) =>
        throw new NotImplementedException($"Pendiente: integrar {http.BaseAddress}");
}

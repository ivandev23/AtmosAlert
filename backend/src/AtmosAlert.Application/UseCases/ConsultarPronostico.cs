using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Application.UseCases;

public sealed class ConsultarPronostico(IWeatherProvider clima)
{
    public const int Dias = 7;

    public Task<Pronostico> EjecutarAsync(GeoPoint punto, CancellationToken ct) =>
        clima.GetForecastAsync(punto, Dias, ct);
}

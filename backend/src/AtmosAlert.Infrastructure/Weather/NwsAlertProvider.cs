using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Entities;
using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Infrastructure.Weather;

public sealed class NwsAlertProvider(HttpClient http) : IAlertProvider
{
    // TODO: llamar a alerts/active?point={lat},{lon} y mapear la respuesta.
    // Lanza una excepción a propósito: una lista vacía parecería "no hay alertas".
    public Task<IReadOnlyList<Alerta>> GetActiveAsync(GeoPoint point, CancellationToken ct) =>
        throw new NotImplementedException($"Pendiente: integrar {http.BaseAddress}");
}

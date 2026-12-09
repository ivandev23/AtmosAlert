using AtmosAlert.Domain.Entities;
using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Application.Ports;

public interface IAlertProvider
{
    Task<IReadOnlyList<Alerta>> GetActiveAsync(GeoPoint point, CancellationToken ct);
}

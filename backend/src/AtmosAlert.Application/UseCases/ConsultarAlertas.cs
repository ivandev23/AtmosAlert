using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Entities;
using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Application.UseCases;

public sealed class ConsultarAlertas(IAlertProvider alertas)
{
    public Task<IReadOnlyList<Alerta>> EjecutarAsync(GeoPoint punto, CancellationToken ct) =>
        alertas.GetActiveAsync(punto, ct);
}

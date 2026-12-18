using AtmosAlert.Domain.Entities;
using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Application.Ports;

public interface IAlertProvider
{
    /// <summary>
    /// Devuelve Ok o SinCobertura. Si la consulta falla lanza una excepción: nunca devuelve una lista
    /// vacía por error.
    /// </summary>
    Task<ResultadoAlertas> GetActiveAsync(GeoPoint point, CancellationToken ct);

    /// <summary>
    /// Devuelve las alertas activas más relevantes del territorio NWS ordenadas por severidad y variedad.
    /// </summary>
    Task<ResultadoAlertas> GetDestacadasAsync(int maximo, CancellationToken ct) =>
        Task.FromResult(ResultadoAlertas.Ok([]));
}

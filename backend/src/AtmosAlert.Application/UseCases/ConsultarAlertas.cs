using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Entities;
using AtmosAlert.Domain.ValueObjects;
using Microsoft.Extensions.Logging;

namespace AtmosAlert.Application.UseCases;

public sealed class ConsultarAlertas(IAlertProvider alertas, ILogger<ConsultarAlertas> log)
{
    public async Task<ResultadoAlertas> EjecutarAsync(GeoPoint punto, CancellationToken ct)
    {
        try
        {
            return await alertas.GetActiveAsync(punto, ct);
        }
        catch (Exception e) when (e is not OperationCanceledException || !ct.IsCancellationRequested)
        {
            log.LogWarning(e, "No se pudieron consultar las alertas");
            return ResultadoAlertas.NoDisponible();
        }
    }

    public async Task<ResultadoAlertas> EjecutarDestacadasAsync(int maximo, CancellationToken ct)
    {
        try
        {
            return await alertas.GetDestacadasAsync(maximo, ct);
        }
        catch (Exception e) when (e is not OperationCanceledException || !ct.IsCancellationRequested)
        {
            log.LogWarning(e, "No se pudieron consultar las alertas destacadas del NWS");
            return ResultadoAlertas.NoDisponible();
        }
    }
}

using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Services;
using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Application.UseCases;

public sealed record ResultadoViento(double PasoGrados, IReadOnlyList<VientoPunto> Puntos);

public sealed class ConsultarViento(IWindProvider viento)
{
    public async Task<ResultadoViento> EjecutarAsync(AreaMapa area, int maxPuntos, CancellationToken ct)
    {
        var cuadricula = CuadriculaViento.Calcular(area, maxPuntos);
        var puntos = await viento.GetCurrentWindAsync(cuadricula.Puntos, ct);
        return new ResultadoViento(cuadricula.PasoGrados, puntos);
    }
}

using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Services;
using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Application.UseCases;

public sealed record ResultadoLluviaMapa(double PasoGrados, IReadOnlyList<LluviaPunto> Puntos);

public sealed class ConsultarLluviaMapa(IRainMapProvider lluvia)
{
    public async Task<ResultadoLluviaMapa> EjecutarAsync(AreaMapa area, int maxPuntos, CancellationToken ct)
    {
        var cuadricula = CuadriculaViento.Calcular(area, maxPuntos);

        // El mapa da la vuelta al mundo: se consultan longitudes normalizadas a [-180, 180)
        // sin repetir puntos y se devuelven en la coordenada visible del mapa.
        var normalizados = cuadricula.Puntos.Select(ConsultarViento.Normalizar).ToList();
        var datos = await lluvia.GetCurrentRainAsync(normalizados.Distinct().ToList(), ct);
        var porPunto = datos.GroupBy(d => d.Punto).ToDictionary(g => g.Key, g => g.First());

        var puntos = new List<LluviaPunto>(cuadricula.Puntos.Count);
        for (var i = 0; i < cuadricula.Puntos.Count; i++)
        {
            if (porPunto.TryGetValue(normalizados[i], out var p))
                puntos.Add(p with { Punto = cuadricula.Puntos[i] });
        }

        return new ResultadoLluviaMapa(cuadricula.PasoGrados, puntos);
    }
}

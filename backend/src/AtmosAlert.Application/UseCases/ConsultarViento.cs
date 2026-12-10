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

        // El mapa da la vuelta al mundo, así que puede pedir longitudes fuera de ±180.
        // Se consultan normalizadas (y sin repetir) y se devuelven en la posición pedida.
        var normalizados = cuadricula.Puntos.Select(Normalizar).ToList();
        var datos = await viento.GetCurrentWindAsync(normalizados.Distinct().ToList(), ct);
        var porPunto = datos.GroupBy(d => d.Punto).ToDictionary(g => g.Key, g => g.First());

        var puntos = new List<VientoPunto>(cuadricula.Puntos.Count);
        for (var i = 0; i < cuadricula.Puntos.Count; i++)
        {
            if (porPunto.TryGetValue(normalizados[i], out var v))
                puntos.Add(v with { Punto = cuadricula.Puntos[i] });
        }
        return new ResultadoViento(cuadricula.PasoGrados, puntos);
    }

    /// <summary>Lleva la longitud a [-180, 180).</summary>
    public static GeoPoint Normalizar(GeoPoint p) =>
        p with { Longitud = Math.Round(((p.Longitud + 180) % 360 + 360) % 360 - 180, 4) };
}

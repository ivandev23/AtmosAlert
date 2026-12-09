using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Domain.Services;

public sealed record Cuadricula(double PasoGrados, IReadOnlyList<GeoPoint> Puntos);

/// <summary>
/// Calcula los puntos donde se consulta el viento para un área visible del mapa.
/// Los puntos caen siempre en múltiplos de un paso fijo (0.05°, 0.1°, 0.25°…), así al
/// desplazar el mapa se repiten los mismos puntos y la caché por punto se aprovecha.
/// Se usa el paso más fino que no supere el máximo de puntos.
/// </summary>
public static class CuadriculaViento
{
    public const int MaximoPuntos = 100;
    public const int MinimoPuntos = 16;

    // Con 90° el mundo entero da 3 × 5 = 15 puntos, por debajo del mínimo permitido.
    public static readonly double[] Pasos = [0.05, 0.1, 0.25, 0.5, 1, 2, 2.5, 5, 10, 15, 30, 45, 90];

    private const double Epsilon = 1e-9;

    public static Cuadricula Calcular(AreaMapa area, int maxPuntos = MaximoPuntos)
    {
        maxPuntos = Math.Clamp(maxPuntos, MinimoPuntos, MaximoPuntos);

        foreach (var paso in Pasos)
        {
            var lats = Valores(area.Sur, area.Norte, paso);
            var lons = Valores(area.Oeste, area.Este, paso);
            if (lats.Count * lons.Count > maxPuntos) continue;

            // Si el área es más angosta que el paso en algún eje, se usa su centro.
            if (lats.Count == 0) lats = [Math.Round((area.Sur + area.Norte) / 2, 4)];
            if (lons.Count == 0) lons = [Math.Round((area.Oeste + area.Este) / 2, 4)];

            var puntos = new List<GeoPoint>(lats.Count * lons.Count);
            foreach (var lat in lats)
                foreach (var lon in lons)
                    puntos.Add(new GeoPoint(lat, lon));
            return new Cuadricula(paso, puntos);
        }

        // Inalcanzable con áreas válidas: el paso de 90° da como mucho 15 puntos.
        throw new ArgumentOutOfRangeException(nameof(area), "El área no es válida.");
    }

    private static List<double> Valores(double desde, double hasta, double paso)
    {
        var primero = (long)Math.Ceiling(desde / paso - Epsilon);
        var ultimo = (long)Math.Floor(hasta / paso + Epsilon);
        var lista = new List<double>();
        for (var k = primero; k <= ultimo; k++)
            lista.Add(Math.Round(k * paso, 4));
        return lista;
    }
}

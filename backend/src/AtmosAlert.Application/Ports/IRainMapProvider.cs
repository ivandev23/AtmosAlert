using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Application.Ports;

/// <summary>Precipitación actual estimada por el modelo para un punto de la cuadrícula.</summary>
public sealed record LluviaPunto(
    GeoPoint Punto,
    double PrecipitacionMmh,
    double ProbabilidadPct,
    DateTimeOffset Hora);

public interface IRainMapProvider
{
    /// <summary>Precipitación actual estimada para varios puntos en una sola petición. Omite puntos sin datos.</summary>
    Task<IReadOnlyList<LluviaPunto>> GetCurrentRainAsync(IReadOnlyList<GeoPoint> puntos, CancellationToken ct);
}

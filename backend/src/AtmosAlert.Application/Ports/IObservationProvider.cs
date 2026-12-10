using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Application.Ports;

public enum EstadoObservacion
{
    Real,
    SinCobertura,
    NoDisponible,
}

public sealed record ObservacionActual(
    string EstacionId,
    string EstacionNombre,
    double DistanciaKm,
    DateTimeOffset ReportadoUtc,
    double TemperaturaC,
    double SensacionC,
    double HumedadPct,
    double VientoKmh,
    int? CodigoClima);

public sealed record ResultadoObservacion(
    EstadoObservacion Estado,
    ObservacionActual? Observacion = null,
    string? DetalleError = null)
{
    public static ResultadoObservacion Ok(ObservacionActual observacion) =>
        new(EstadoObservacion.Real, observacion);

    public static ResultadoObservacion SinCobertura() =>
        new(EstadoObservacion.SinCobertura);

    public static ResultadoObservacion NoDisponible(string? detalle = null) =>
        new(EstadoObservacion.NoDisponible, DetalleError: detalle);
}

public sealed record FuenteObservacion(
    EstadoObservacion Estado,
    string? EstacionId = null,
    string? EstacionNombre = null,
    double? DistanciaKm = null);

public interface IObservationProvider
{
    /// <summary>
    /// Busca una estación meteorológica real cercana y vigente. Si el servicio falla lanza
    /// excepción para no ocultar la falla como "sin cobertura".
    /// </summary>
    Task<ResultadoObservacion> GetNearestAsync(GeoPoint point, CancellationToken ct);
}

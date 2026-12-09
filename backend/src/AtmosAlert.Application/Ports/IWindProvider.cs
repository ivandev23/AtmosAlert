using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Application.Ports;

/// <summary>Viento actual en un punto. <see cref="Punto"/> es el punto pedido, no el de la malla del proveedor.</summary>
public record VientoPunto(
    GeoPoint Punto, double VelocidadKmh, double DireccionGrados, double? RafagaKmh, DateTimeOffset Hora);

public interface IWindProvider
{
    /// <summary>Viento actual para varios puntos en una sola consulta. Omite los puntos sin datos.</summary>
    Task<IReadOnlyList<VientoPunto>> GetCurrentWindAsync(IReadOnlyList<GeoPoint> puntos, CancellationToken ct);
}

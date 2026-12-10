using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Application.Ports;

public sealed record LugarReverso(
    string Nombre,
    string Region,
    string Pais,
    string CodigoPais);

public interface IReverseGeocodingProvider
{
    /// <summary>
    /// Obtiene el nombre del lugar correspondiente a las coordenadas, o null si no existe localidad
    /// (por ejemplo, en mar abierto). Lanza excepción si el proveedor falla.
    /// </summary>
    Task<LugarReverso?> BuscarPorCoordenadasAsync(GeoPoint punto, CancellationToken ct);
}

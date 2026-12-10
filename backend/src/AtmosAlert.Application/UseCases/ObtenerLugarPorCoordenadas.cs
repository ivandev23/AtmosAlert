using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Application.UseCases;

public sealed class ObtenerLugarPorCoordenadas(IReverseGeocodingProvider reverso)
{
    public Task<LugarReverso?> EjecutarAsync(GeoPoint punto, CancellationToken ct) =>
        reverso.BuscarPorCoordenadasAsync(punto, ct);
}

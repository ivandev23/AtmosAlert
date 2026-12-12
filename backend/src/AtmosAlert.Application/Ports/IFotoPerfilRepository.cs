using AtmosAlert.Domain.Entities;

namespace AtmosAlert.Application.Ports;

public interface IFotoPerfilRepository
{
    Task<FotoPerfil?> ObtenerAsync(Guid usuarioId, CancellationToken ct = default);
    Task<DateTimeOffset?> ObtenerActualizadaEnAsync(Guid usuarioId, CancellationToken ct = default);
    Task<DateTimeOffset> GuardarAsync(Guid usuarioId, byte[] webp, DateTimeOffset ahora, CancellationToken ct = default);
    Task EliminarAsync(Guid usuarioId, CancellationToken ct = default);
}

using AtmosAlert.Domain.Entities;

namespace AtmosAlert.Application.Ports;

public interface ILugarFavoritoRepository
{
    Task<IReadOnlyList<LugarFavorito>> ListarAsync(Guid usuarioId, CancellationToken ct);
    Task AgregarAsync(LugarFavorito lugar, CancellationToken ct);
}

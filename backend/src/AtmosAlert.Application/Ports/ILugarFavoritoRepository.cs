using AtmosAlert.Domain.Entities;

namespace AtmosAlert.Application.Ports;

public enum ResultadoAlta { Creado, MaximoAlcanzado, UsuarioInexistente }

public interface ILugarFavoritoRepository
{
    Task<IReadOnlyList<LugarFavorito>> ListarAsync(Guid usuarioId, CancellationToken ct);
    Task<LugarFavorito?> ObtenerAsync(Guid usuarioId, Guid id, CancellationToken ct);
    Task<ResultadoAlta> AgregarAsync(LugarFavorito lugar, int maximo, CancellationToken ct);
    Task<bool> ActualizarAsync(LugarFavorito lugar, CancellationToken ct);
    Task<bool> EliminarAsync(Guid usuarioId, Guid id, CancellationToken ct);
}

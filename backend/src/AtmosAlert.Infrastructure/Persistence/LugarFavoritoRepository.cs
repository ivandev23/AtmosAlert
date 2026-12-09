using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace AtmosAlert.Infrastructure.Persistence;

public sealed class LugarFavoritoRepository(AtmosAlertDbContext db) : ILugarFavoritoRepository
{
    public async Task<IReadOnlyList<LugarFavorito>> ListarAsync(Guid usuarioId, CancellationToken ct) =>
        await db.LugaresFavoritos.Where(l => l.UsuarioId == usuarioId).ToListAsync(ct);

    public async Task AgregarAsync(LugarFavorito lugar, CancellationToken ct)
    {
        db.LugaresFavoritos.Add(lugar);
        await db.SaveChangesAsync(ct);
    }
}

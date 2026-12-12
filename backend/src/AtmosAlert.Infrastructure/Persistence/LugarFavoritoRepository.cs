using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace AtmosAlert.Infrastructure.Persistence;

public sealed class LugarFavoritoRepository(AtmosAlertDbContext db) : ILugarFavoritoRepository
{
    public async Task<IReadOnlyList<LugarFavorito>> ListarAsync(Guid usuarioId, CancellationToken ct) =>
        await db.LugaresFavoritos
            .AsNoTracking()
            .Include(l => l.Limites)
            .Where(l => l.UsuarioId == usuarioId)
            .OrderBy(l => l.CreadoEn)
            .ToListAsync(ct);

    public Task<LugarFavorito?> ObtenerAsync(Guid usuarioId, Guid id, CancellationToken ct) =>
        db.LugaresFavoritos
            .AsNoTracking()
            .Include(l => l.Limites)
            .FirstOrDefaultAsync(l => l.UsuarioId == usuarioId && l.Id == id, ct);

    public async Task<ResultadoAlta> AgregarAsync(LugarFavorito lugar, int maximo, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);

        // Bloquea la fila del usuario para que dos altas simultáneas no cuenten a la vez y superen el máximo.
        var existe = await db.Usuarios
            .FromSqlInterpolated($"SELECT * FROM \"Usuarios\" WHERE \"Id\" = {lugar.UsuarioId} FOR UPDATE")
            .AsNoTracking()
            .AnyAsync(ct);
        if (!existe) return ResultadoAlta.UsuarioInexistente;

        var total = await db.LugaresFavoritos.CountAsync(l => l.UsuarioId == lugar.UsuarioId, ct);
        if (total >= maximo) return ResultadoAlta.MaximoAlcanzado;

        db.LugaresFavoritos.Add(lugar);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return ResultadoAlta.Creado;
    }

    public async Task<bool> ActualizarAsync(LugarFavorito lugar, CancellationToken ct)
    {
        var actual = await db.LugaresFavoritos
            .Include(l => l.Limites)
            .FirstOrDefaultAsync(l => l.UsuarioId == lugar.UsuarioId && l.Id == lugar.Id, ct);
        if (actual is null) return false;

        actual.Nombre = lugar.Nombre;
        actual.Latitud = lugar.Latitud;
        actual.Longitud = lugar.Longitud;

        var nuevas = lugar.Limites.ToDictionary(l => l.Actividad);
        for (var i = actual.Limites.Count - 1; i >= 0; i--)
        {
            var existente = actual.Limites[i];
            if (!nuevas.Remove(existente.Actividad, out var entrada))
            {
                actual.Limites.RemoveAt(i);
                continue;
            }
            existente.LluviaMaximaPct = entrada.LluviaMaximaPct;
            existente.VientoMaximoKmh = entrada.VientoMaximoKmh;
            existente.TemperaturaMinimaC = entrada.TemperaturaMinimaC;
            existente.TemperaturaMaximaC = entrada.TemperaturaMaximaC;
            existente.UvMaximo = entrada.UvMaximo;
        }
        foreach (var agregada in nuevas.Values)
            actual.Limites.Add(LimiteFavorito.De(agregada.Actividad, agregada.ALimites()));

        await db.SaveChangesAsync(ct);
        return true;
    }

    public async Task<bool> EliminarAsync(Guid usuarioId, Guid id, CancellationToken ct) =>
        await db.LugaresFavoritos.Where(l => l.UsuarioId == usuarioId && l.Id == id).ExecuteDeleteAsync(ct) > 0;
}

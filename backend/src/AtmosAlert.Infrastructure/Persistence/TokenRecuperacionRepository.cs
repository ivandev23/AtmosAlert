using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace AtmosAlert.Infrastructure.Persistence;

public sealed class TokenRecuperacionRepository(AtmosAlertDbContext db) : ITokenRecuperacionRepository
{
    public Task<TokenRecuperacion?> ObtenerActivoPorUsuarioAsync(Guid usuarioId, CancellationToken ct) =>
        db.TokensRecuperacion
            .AsNoTracking()
            .Where(t => t.UsuarioId == usuarioId && t.UsadoEn == null)
            .OrderByDescending(t => t.CreadoEn)
            .FirstOrDefaultAsync(ct);

    public async Task ReemplazarActivoAsync(TokenRecuperacion nuevoToken, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);

        await db.TokensRecuperacion
            .Where(t => t.UsuarioId == nuevoToken.UsuarioId && t.UsadoEn == null)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.UsadoEn, nuevoToken.CreadoEn), ct);

        db.TokensRecuperacion.Add(nuevoToken);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
    }

    public Task RegistrarIntentoFallidoAsync(Guid tokenId, DateTimeOffset ahora, CancellationToken ct) =>
        db.TokensRecuperacion
            .Where(t => t.Id == tokenId && t.UsadoEn == null)
            .ExecuteUpdateAsync(s => s
                .SetProperty(t => t.IntentosFallidos, t => t.IntentosFallidos + 1)
                .SetProperty(
                    t => t.UsadoEn,
                    t => t.IntentosFallidos + 1 >= TokenRecuperacion.MaxIntentosFallidos ? ahora : null),
                ct);

    public async Task<bool> ConsumirYActualizarPasswordAsync(
        Guid usuarioId,
        Guid tokenId,
        string nuevoPasswordHash,
        DateTimeOffset ahora,
        CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);

        // Consumo condicional atómico: evita reutilización si llegan dos peticiones simultáneas.
        var consumidos = await db.TokensRecuperacion
            .Where(t => t.Id == tokenId
                && t.UsuarioId == usuarioId
                && t.UsadoEn == null
                && t.IntentosFallidos < TokenRecuperacion.MaxIntentosFallidos
                && t.ExpiraEn > ahora)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.UsadoEn, ahora), ct);

        if (consumidos == 0)
        {
            await tx.RollbackAsync(ct);
            return false;
        }

        await db.TokensRecuperacion
            .Where(t => t.UsuarioId == usuarioId && t.UsadoEn == null)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.UsadoEn, ahora), ct);

        var actualizados = await db.Usuarios
            .Where(u => u.Id == usuarioId)
            .ExecuteUpdateAsync(s => s
                .SetProperty(u => u.PasswordHash, nuevoPasswordHash)
                .SetProperty(u => u.VersionSesion, u => u.VersionSesion + 1),
                ct);

        if (actualizados == 0)
        {
            await tx.RollbackAsync(ct);
            return false;
        }

        await tx.CommitAsync(ct);
        return true;
    }
}

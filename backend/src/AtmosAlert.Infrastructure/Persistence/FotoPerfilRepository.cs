using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace AtmosAlert.Infrastructure.Persistence;

public sealed class FotoPerfilRepository(AtmosAlertDbContext db) : IFotoPerfilRepository
{
    public Task<FotoPerfil?> ObtenerAsync(Guid usuarioId, CancellationToken ct = default) =>
        db.FotosPerfil.AsNoTracking().FirstOrDefaultAsync(f => f.UsuarioId == usuarioId, ct);

    public Task<DateTimeOffset?> ObtenerActualizadaEnAsync(Guid usuarioId, CancellationToken ct = default) =>
        db.FotosPerfil.AsNoTracking()
            .Where(f => f.UsuarioId == usuarioId)
            .Select(f => (DateTimeOffset?)f.ActualizadaEn)
            .FirstOrDefaultAsync(ct);

    public async Task<DateTimeOffset> GuardarAsync(
        Guid usuarioId, byte[] webp, DateTimeOffset ahora, CancellationToken ct = default)
    {
        // Upsert atómico por clave primaria para que dos subidas simultáneas no choquen.
        await db.Database.ExecuteSqlInterpolatedAsync(
            $"""
            INSERT INTO "FotosPerfil" ("UsuarioId", "Contenido", "ActualizadaEn")
            VALUES ({usuarioId}, {webp}, {ahora})
            ON CONFLICT ("UsuarioId") DO UPDATE
            SET "Contenido" = EXCLUDED."Contenido",
                "ActualizadaEn" = EXCLUDED."ActualizadaEn";
            """,
            ct);
        return ahora;
    }

    public Task EliminarAsync(Guid usuarioId, CancellationToken ct = default) =>
        db.FotosPerfil.Where(f => f.UsuarioId == usuarioId).ExecuteDeleteAsync(ct);
}

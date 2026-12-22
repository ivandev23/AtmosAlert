using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace AtmosAlert.Infrastructure.Persistence;

public sealed class UsuarioRepository(AtmosAlertDbContext db) : IUsuarioRepository
{
    public Task<Usuario?> ObtenerPorEmailAsync(string emailNormalizado, CancellationToken ct) =>
        db.Usuarios.AsNoTracking().FirstOrDefaultAsync(u => u.Email == emailNormalizado, ct);

    public Task<Usuario?> ObtenerPorIdAsync(Guid id, CancellationToken ct) =>
        db.Usuarios.AsNoTracking().FirstOrDefaultAsync(u => u.Id == id, ct);

    public Task<int?> ObtenerVersionSesionAsync(Guid id, CancellationToken ct) =>
        db.Usuarios
            .Where(u => u.Id == id)
            .Select(u => (int?)u.VersionSesion)
            .FirstOrDefaultAsync(ct);

    public Task<bool> AgregarAsync(Usuario usuario, CancellationToken ct)
    {
        db.Usuarios.Add(usuario);
        return GuardarAsync(usuario, ct);
    }

    public Task<bool> ActualizarAsync(Usuario usuario, CancellationToken ct)
    {
        db.Usuarios.Update(usuario);
        return GuardarAsync(usuario, ct);
    }

    /// <returns>false si el correo choca con el índice único.</returns>
    private async Task<bool> GuardarAsync(Usuario usuario, CancellationToken ct)
    {
        try
        {
            await db.SaveChangesAsync(ct);
            return true;
        }
        catch (DbUpdateException e) when (e.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            db.Entry(usuario).State = EntityState.Detached;
            return false;
        }
    }
}

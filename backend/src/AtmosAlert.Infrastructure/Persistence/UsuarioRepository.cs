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

    public async Task<bool> AgregarAsync(Usuario usuario, CancellationToken ct)
    {
        db.Usuarios.Add(usuario);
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

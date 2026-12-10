using AtmosAlert.Application.Ports;

namespace AtmosAlert.Application.UseCases;

public sealed class ObtenerUsuarioActual(IUsuarioRepository usuarios)
{
    /// <returns>El usuario, o null si ya no existe (token de una cuenta borrada).</returns>
    public async Task<UsuarioActual?> EjecutarAsync(Guid id, CancellationToken ct)
    {
        var usuario = await usuarios.ObtenerPorIdAsync(id, ct);
        return usuario is null ? null : UsuarioActual.De(usuario);
    }
}

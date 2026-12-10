using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Entities;

namespace AtmosAlert.Application.UseCases;

public sealed record SesionIniciada(string Token, DateTimeOffset ExpiraEn, UsuarioActual Usuario);

public sealed class IniciarSesion(IUsuarioRepository usuarios, IPasswordHasher hasher, ITokenService tokens)
{
    /// <returns>La sesión, o null si las credenciales son incorrectas (exista o no el email).</returns>
    public async Task<SesionIniciada?> EjecutarAsync(string? email, string? password, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrEmpty(password)) return null;

        var usuario = await usuarios.ObtenerPorEmailAsync(Usuario.NormalizarEmail(email), ct);
        if (usuario is null)
        {
            // Gasta un hash para que responder "no existe" no sea más rápido que "clave mala".
            hasher.Hash(password);
            return null;
        }

        if (!hasher.Verificar(usuario.PasswordHash, password)) return null;

        var emitido = tokens.Generar(usuario);
        return new(emitido.Token, emitido.ExpiraEn, UsuarioActual.De(usuario));
    }
}

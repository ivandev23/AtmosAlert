using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Entities;

namespace AtmosAlert.Application.UseCases;

public enum EstadoRegistro { Creado, EmailDuplicado, Invalido }

public sealed record ResultadoRegistro(
    EstadoRegistro Estado,
    UsuarioActual? Usuario = null,
    Dictionary<string, string[]>? Errores = null);

public sealed class RegistrarUsuario(IUsuarioRepository usuarios, IPasswordHasher hasher, TimeProvider reloj)
{
    public async Task<ResultadoRegistro> EjecutarAsync(string? email, string? password, CancellationToken ct)
    {
        var errores = Usuario.Validar(email, password);
        if (errores.Count > 0) return new(EstadoRegistro.Invalido, Errores: errores);

        var emailNormalizado = Usuario.NormalizarEmail(email);
        if (await usuarios.ObtenerPorEmailAsync(emailNormalizado, ct) is not null)
            return new(EstadoRegistro.EmailDuplicado);

        var usuario = Usuario.Crear(emailNormalizado, hasher.Hash(password!), reloj.GetUtcNow());

        // Si dos registros llegan a la vez, el índice único decide y AgregarAsync devuelve false.
        if (!await usuarios.AgregarAsync(usuario, ct))
            return new(EstadoRegistro.EmailDuplicado);

        return new(EstadoRegistro.Creado, UsuarioActual.De(usuario));
    }
}

using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Entities;

namespace AtmosAlert.Application.UseCases;

public enum EstadoRestablecimiento { Actualizada, DatosInvalidos, TokenInvalidoOExpirado, LimiteExcedido }

public sealed record ResultadoRestablecimiento(
    EstadoRestablecimiento Estado,
    Dictionary<string, string[]>? Errores = null,
    int RetryAfterSegundos = 0);

public sealed class RestablecerContrasena(
    IUsuarioRepository usuarios,
    ITokenRecuperacionRepository tokens,
    IPasswordHasher hasher,
    ILimitadorRecuperacion limitador,
    TimeProvider reloj)
{
    public async Task<ResultadoRestablecimiento> EjecutarAsync(
        string? email,
        string? token,
        string? nuevaPassword,
        string? ip,
        CancellationToken ct)
    {
        var emailNormalizado = Usuario.NormalizarEmail(email);
        var codigoNormalizado = TokenRecuperacion.NormalizarCodigo(token);
        var errores = new Dictionary<string, string[]>();

        if (!Usuario.EmailEsValido(emailNormalizado))
            errores["email"] = ["Escribe un correo electrónico válido."];

        if (string.IsNullOrEmpty(codigoNormalizado))
            errores["token"] = ["Escribe el código de recuperación."];

        if (Usuario.ErrorPassword(nuevaPassword) is { } errorPassword)
            errores["nuevaPassword"] = [errorPassword];

        if (errores.Count > 0)
            return new(EstadoRestablecimiento.DatosInvalidos, Errores: errores);

        var limite = limitador.VerificarIntentoRestablecimiento(emailNormalizado, ip);
        if (!limite.Permitido)
            return new(EstadoRestablecimiento.LimiteExcedido, RetryAfterSegundos: limite.ReintentarEnSegundos);

        if (!TokenRecuperacion.FormatoCodigoEsValido(codigoNormalizado))
            return new(EstadoRestablecimiento.TokenInvalidoOExpirado);

        var usuario = await usuarios.ObtenerPorEmailAsync(emailNormalizado, ct);
        if (usuario is null)
            return new(EstadoRestablecimiento.TokenInvalidoOExpirado);

        var ahora = reloj.GetUtcNow();
        var activo = await tokens.ObtenerActivoPorUsuarioAsync(usuario.Id, ct);
        if (activo is null || !activo.EstaActivo(ahora))
            return new(EstadoRestablecimiento.TokenInvalidoOExpirado);

        if (!activo.CoincideConCodigo(codigoNormalizado))
        {
            await tokens.RegistrarIntentoFallidoAsync(activo.Id, ahora, ct);
            return new(EstadoRestablecimiento.TokenInvalidoOExpirado);
        }

        var nuevoHash = hasher.Hash(nuevaPassword!);
        var actualizada = await tokens.ConsumirYActualizarPasswordAsync(
            usuario.Id,
            activo.Id,
            nuevoHash,
            ahora,
            ct);

        return actualizada
            ? new(EstadoRestablecimiento.Actualizada)
            : new(EstadoRestablecimiento.TokenInvalidoOExpirado);
    }
}

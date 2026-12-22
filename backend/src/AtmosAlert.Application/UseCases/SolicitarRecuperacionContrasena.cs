using System.Globalization;
using System.Security.Cryptography;
using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Entities;

namespace AtmosAlert.Application.UseCases;

public enum EstadoSolicitudRecuperacion { Enviado, Invalido, LimiteExcedido }

public sealed record ResultadoSolicitudRecuperacion(
    EstadoSolicitudRecuperacion Estado,
    Dictionary<string, string[]>? Errores = null,
    int RetryAfterSegundos = 0);

public sealed class SolicitarRecuperacionContrasena(
    IUsuarioRepository usuarios,
    ITokenRecuperacionRepository tokens,
    IServicioCorreo correo,
    ILimitadorRecuperacion limitador,
    TimeProvider reloj)
{
    public async Task<ResultadoSolicitudRecuperacion> EjecutarAsync(
        string? email,
        string? ip,
        CancellationToken ct)
    {
        var emailNormalizado = Usuario.NormalizarEmail(email);
        if (!Usuario.EmailEsValido(emailNormalizado))
        {
            return new(
                EstadoSolicitudRecuperacion.Invalido,
                Errores: new() { ["email"] = ["Escribe un correo electrónico válido."] });
        }

        var limite = limitador.VerificarSolicitud(emailNormalizado, ip);
        if (!limite.Permitido)
        {
            return new(
                EstadoSolicitudRecuperacion.LimiteExcedido,
                RetryAfterSegundos: limite.ReintentarEnSegundos);
        }

        var usuario = await usuarios.ObtenerPorEmailAsync(emailNormalizado, ct);
        if (usuario is null)
        {
            // Evita diferencias triviales de cómputo y mantiene la misma respuesta genérica.
            TokenRecuperacion.HashCodigo("000000");
            return new(EstadoSolicitudRecuperacion.Enviado);
        }

        var codigo = RandomNumberGenerator.GetInt32(0, 1_000_000).ToString("D6", CultureInfo.InvariantCulture);
        var hash = TokenRecuperacion.HashCodigo(codigo);
        var ahora = reloj.GetUtcNow();

        await tokens.ReemplazarActivoAsync(TokenRecuperacion.Crear(usuario.Id, hash, ahora), ct);
        await correo.EnviarCodigoRecuperacionAsync(usuario.Email, codigo, TokenRecuperacion.DuracionCodigo, ct);

        return new(EstadoSolicitudRecuperacion.Enviado);
    }
}

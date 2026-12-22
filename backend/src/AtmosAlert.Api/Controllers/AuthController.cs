using System.Globalization;
using AtmosAlert.Api.Authentication;
using AtmosAlert.Api.Contracts;
using AtmosAlert.Application.UseCases;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AtmosAlert.Api.Controllers;

[ApiController]
[Route("api/auth")]
public sealed class AuthController(
    RegistrarUsuario registrar,
    IniciarSesion iniciarSesion,
    ObtenerUsuarioActual obtenerUsuario,
    SolicitarRecuperacionContrasena solicitarRecuperacion,
    RestablecerContrasena restablecerContrasena) : ControllerBase
{
    [HttpPost("registro")]
    public async Task<IActionResult> Registro([FromBody] RegistroRequest request, CancellationToken ct)
    {
        var r = await registrar.EjecutarAsync(request.Email, request.Password, ct);

        return r.Estado switch
        {
            EstadoRegistro.Creado => StatusCode(StatusCodes.Status201Created, r.Usuario),
            EstadoRegistro.EmailDuplicado => Conflict(new ProblemDetails
            {
                Status = StatusCodes.Status409Conflict,
                Title = "Correo ya registrado",
                Detail = "Ya existe una cuenta con ese correo electrónico.",
            }),
            _ => BadRequest(new ValidationProblemDetails(r.Errores!)),
        };
    }

    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] LoginRequest request, CancellationToken ct)
    {
        var sesion = await iniciarSesion.EjecutarAsync(request.Email, request.Password, ct);

        // Mismo mensaje exista o no el email: no revelamos qué correos tienen cuenta.
        if (sesion is null)
            return Unauthorized(new ProblemDetails
            {
                Status = StatusCodes.Status401Unauthorized,
                Title = "Credenciales incorrectas",
                Detail = "Correo o contraseña incorrectos.",
            });

        return Ok(new { token = sesion.Token, expiraEn = sesion.ExpiraEn, usuario = sesion.Usuario });
    }

    /// <summary>
    /// Inicia el flujo de recuperación de contraseña.
    /// Contratos: 200 OK (mismo mensaje exista o no el correo), 400 ValidationProblemDetails, 429 ProblemDetails.
    /// </summary>
    [HttpPost("forgot-password")]
    public async Task<IActionResult> ForgotPassword([FromBody] ForgotPasswordRequest request, CancellationToken ct)
    {
        var ip = HttpContext.Connection.RemoteIpAddress?.ToString();
        var r = await solicitarRecuperacion.EjecutarAsync(request.Email, ip, ct);

        return r.Estado switch
        {
            EstadoSolicitudRecuperacion.Enviado => Ok(new
            {
                mensaje = "Si el correo está registrado, recibirás un código de recuperación en unos minutos.",
            }),
            EstadoSolicitudRecuperacion.LimiteExcedido => DemasiadasSolicitudes(r.RetryAfterSegundos),
            _ => BadRequest(new ValidationProblemDetails(r.Errores!)),
        };
    }

    /// <summary>
    /// Restablece la contraseña validando el código de un solo uso y cerrando sesiones previas.
    /// Contratos: 200 OK, 400 ValidationProblemDetails (campos) o ProblemDetails (código inválido/expirado), 429 ProblemDetails.
    /// </summary>
    [HttpPost("reset-password")]
    public async Task<IActionResult> ResetPassword([FromBody] ResetPasswordRequest request, CancellationToken ct)
    {
        var ip = HttpContext.Connection.RemoteIpAddress?.ToString();
        var r = await restablecerContrasena.EjecutarAsync(
            request.Email,
            request.Token,
            request.NuevaPassword,
            ip,
            ct);

        return r.Estado switch
        {
            EstadoRestablecimiento.Actualizada => Ok(new
            {
                mensaje = "Tu contraseña se restableció correctamente. Ya puedes iniciar sesión.",
            }),
            EstadoRestablecimiento.LimiteExcedido => DemasiadasSolicitudes(r.RetryAfterSegundos),
            EstadoRestablecimiento.TokenInvalidoOExpirado => BadRequest(new ProblemDetails
            {
                Status = StatusCodes.Status400BadRequest,
                Title = "Código inválido o expirado",
                Detail = "El código de recuperación es inválido o ha expirado. Solicita uno nuevo.",
            }),
            _ => BadRequest(new ValidationProblemDetails(r.Errores!)),
        };
    }

    [Authorize]
    [HttpGet("yo")]
    public async Task<IActionResult> Yo(CancellationToken ct)
    {
        if (User.UsuarioId() is not { } id) return Unauthorized();

        var usuario = await obtenerUsuario.EjecutarAsync(id, ct);
        return usuario is null ? Unauthorized() : Ok(usuario);
    }

    private ObjectResult DemasiadasSolicitudes(int retryAfterSegundos)
    {
        var espera = Math.Max(1, retryAfterSegundos);
        Response.Headers.RetryAfter = espera.ToString(CultureInfo.InvariantCulture);
        var minutos = Math.Max(1, (int)Math.Ceiling(espera / 60.0));
        return StatusCode(StatusCodes.Status429TooManyRequests, new ProblemDetails
        {
            Status = StatusCodes.Status429TooManyRequests,
            Title = "Demasiadas solicitudes",
            Detail = $"Has superado el límite de solicitudes. Intenta nuevamente en {minutos} min.",
        });
    }
}

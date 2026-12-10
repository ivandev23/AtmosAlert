using AtmosAlert.Api.Contracts;
using AtmosAlert.Application.UseCases;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.IdentityModel.JsonWebTokens;

namespace AtmosAlert.Api.Controllers;

[ApiController]
[Route("api/auth")]
public sealed class AuthController(
    RegistrarUsuario registrar,
    IniciarSesion iniciarSesion,
    ObtenerUsuarioActual obtenerUsuario) : ControllerBase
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

    [Authorize]
    [HttpGet("yo")]
    public async Task<IActionResult> Yo(CancellationToken ct)
    {
        var sub = User.FindFirst(JwtRegisteredClaimNames.Sub)?.Value;
        if (!Guid.TryParse(sub, out var id)) return Unauthorized();

        var usuario = await obtenerUsuario.EjecutarAsync(id, ct);
        return usuario is null ? Unauthorized() : Ok(usuario);
    }
}

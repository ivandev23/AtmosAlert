using AtmosAlert.Api.Authentication;
using AtmosAlert.Api.Contracts;
using AtmosAlert.Application.UseCases;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AtmosAlert.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/perfil")]
public sealed class PerfilController(GestionarPerfil perfil) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Get(CancellationToken ct)
    {
        if (User.UsuarioId() is not { } id) return Unauthorized();
        return await perfil.ObtenerAsync(id, ct) is { } p ? Ok(p) : Unauthorized();
    }

    [HttpPut]
    public async Task<IActionResult> Put([FromBody] ActualizarPerfilRequest request, CancellationToken ct)
    {
        if (User.UsuarioId() is not { } id) return Unauthorized();
        var r = await perfil.ActualizarAsync(
            id, request.Nombre, request.Email, request.UnidadTemperatura, request.PasswordActual, ct);

        return r.Estado switch
        {
            EstadoPerfil.Ok => Ok(r.Perfil),
            EstadoPerfil.UsuarioInexistente => Unauthorized(),
            EstadoPerfil.EmailDuplicado => Conflict(new ProblemDetails
            {
                Status = StatusCodes.Status409Conflict,
                Title = "Correo ya registrado",
                Detail = "Ya existe una cuenta con ese correo electrónico.",
            }),
            _ => BadRequest(new ValidationProblemDetails(r.Errores!)),
        };
    }
}

using AtmosAlert.Api.Authentication;
using AtmosAlert.Api.Contracts;
using AtmosAlert.Application.UseCases;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AtmosAlert.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/perfil")]
public sealed class PerfilController(GestionarPerfil perfil, GestionarFoto fotos) : ControllerBase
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

    [HttpGet("foto")]
    public async Task<IActionResult> ObtenerFoto(CancellationToken ct)
    {
        if (User.UsuarioId() is not { } uid) return Unauthorized();
        if (await fotos.ObtenerAsync(uid, ct) is not { } bytes) return NotFound();

        Response.Headers.CacheControl = "private, no-store";
        return File(bytes, "image/webp");
    }

    [HttpPost("foto")]
    [RequestSizeLimit(3 * 1024 * 1024)]
    [RequestFormLimits(MultipartBodyLengthLimit = 3 * 1024 * 1024)]
    public async Task<IActionResult> SubirFoto(IFormFile? foto, CancellationToken ct)
    {
        if (User.UsuarioId() is not { } uid) return Unauthorized();

        if (foto is null)
            return ErrorFoto("Elige una imagen JPG, PNG o WebP.");

        // Corta antes de copiar a memoria si el archivo ya declara más de 2 MB.
        if (foto.Length > GestionarFoto.TamanoMaximoBytes)
            return ErrorFoto("La foto no puede superar 2 MB.");

        await using var ms = new MemoryStream((int)Math.Min(foto.Length, GestionarFoto.TamanoMaximoBytes));
        await foto.CopyToAsync(ms, ct);

        var r = await fotos.SubirAsync(uid, ms.ToArray(), ct);
        return r.Estado switch
        {
            EstadoFoto.Ok => Ok(r.Perfil),
            EstadoFoto.UsuarioInexistente => Unauthorized(),
            _ => ErrorFoto(r.MensajeError!),
        };
    }

    [HttpDelete("foto")]
    public async Task<IActionResult> EliminarFoto(CancellationToken ct)
    {
        if (User.UsuarioId() is not { } uid) return Unauthorized();
        await fotos.EliminarAsync(uid, ct);
        return NoContent();
    }

    private BadRequestObjectResult ErrorFoto(string mensaje) =>
        BadRequest(new ValidationProblemDetails(new Dictionary<string, string[]> { ["foto"] = [mensaje] }));
}

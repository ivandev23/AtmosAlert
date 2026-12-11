using AtmosAlert.Api.Authentication;
using AtmosAlert.Api.Contracts;
using AtmosAlert.Api.Mapping;
using AtmosAlert.Api.Validation;
using AtmosAlert.Application.UseCases;
using AtmosAlert.Domain.Services;
using AtmosAlert.Domain.ValueObjects;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AtmosAlert.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/favoritos")]
public sealed class FavoritosController(GestionarFavoritos favoritos, ConsultarMejorDia mejorDia) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Listar(CancellationToken ct) =>
        User.UsuarioId() is { } uid ? Ok(await favoritos.ListarAsync(uid, ct)) : Unauthorized();

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Obtener(Guid id, CancellationToken ct)
    {
        if (User.UsuarioId() is not { } uid) return Unauthorized();
        return await favoritos.ObtenerAsync(uid, id, ct) is { } fav ? Ok(fav) : NotFound();
    }

    [HttpPost]
    public async Task<IActionResult> Crear([FromBody] FavoritoRequest request, CancellationToken ct)
    {
        if (User.UsuarioId() is not { } uid) return Unauthorized();

        var r = await favoritos.CrearAsync(
            uid, request.Nombre, request.Latitud, request.Longitud, Mapear(request.Actividades), ct);

        return r.Estado switch
        {
            EstadoFavorito.Ok => CreatedAtAction(nameof(Obtener), new { id = r.Favorito!.Id }, r.Favorito),
            EstadoFavorito.MaximoAlcanzado => Conflict(new ProblemDetails
            {
                Status = StatusCodes.Status409Conflict,
                Title = "Límite de favoritos alcanzado",
                Detail = $"Llegaste al máximo de {favoritos.Maximo} lugares favoritos.",
            }),
            EstadoFavorito.UsuarioInexistente => Unauthorized(),
            _ => BadRequest(new ValidationProblemDetails(r.Errores!)),
        };
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Editar(Guid id, [FromBody] FavoritoRequest request, CancellationToken ct)
    {
        if (User.UsuarioId() is not { } uid) return Unauthorized();

        var r = await favoritos.EditarAsync(
            uid, id, request.Nombre, request.Latitud, request.Longitud, Mapear(request.Actividades), ct);

        return r.Estado switch
        {
            EstadoFavorito.Ok => Ok(r.Favorito),
            EstadoFavorito.NoEncontrado => NotFound(),
            _ => BadRequest(new ValidationProblemDetails(r.Errores!)),
        };
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Eliminar(Guid id, CancellationToken ct)
    {
        if (User.UsuarioId() is not { } uid) return Unauthorized();
        return await favoritos.EliminarAsync(uid, id, ct) ? NoContent() : NotFound();
    }

    [HttpGet("{id:guid}/mejor-dia")]
    public async Task<IActionResult> MejorDia(
        Guid id, [FromQuery] string? actividad, [FromQuery] string? unidad, CancellationToken ct)
    {
        if (User.UsuarioId() is not { } uid) return Unauthorized();

        if (!SolicitudClima.TryUnidad(unidad, out var unidadParsed))
            return ErrorCampo("unidad", SolicitudClima.MensajeUnidad);

        if (!LimitesPorActividad.TryParse(actividad, out var actParsed))
            return ErrorCampo("actividad", SolicitudClima.MensajeActividad);

        if (await favoritos.ObtenerAsync(uid, id, ct) is not { } fav) return NotFound();

        var clave = actParsed.ToString();
        var limite = fav.Actividades.FirstOrDefault(a =>
            string.Equals(a.Actividad, clave, StringComparison.OrdinalIgnoreCase));

        if (limite is null)
            return ErrorCampo("actividad", "Este favorito no tiene configurada esa actividad.");

        var resultado = await mejorDia.EjecutarAsync(
            new GeoPoint(fav.Latitud, fav.Longitud),
            actParsed,
            new LimitesActividad(
                limite.LluviaMaximaPct,
                limite.VientoMaximoKmh,
                limite.TemperaturaMinimaC,
                limite.TemperaturaMaximaC,
                limite.UvMaximo),
            unidadParsed,
            ct);

        return Ok(MejorDiaMapper.A(resultado));
    }

    private BadRequestObjectResult ErrorCampo(string campo, string mensaje) =>
        BadRequest(new ValidationProblemDetails(new Dictionary<string, string[]> { [campo] = [mensaje] }));

    private static List<ActividadEntrada>? Mapear(List<LimiteRequest>? actividades) =>
        actividades?.Select(a => new ActividadEntrada(
            a.Actividad, a.LluviaMaximaPct, a.VientoMaximoKmh,
            a.TemperaturaMinimaC, a.TemperaturaMaximaC, a.UvMaximo)).ToList();
}

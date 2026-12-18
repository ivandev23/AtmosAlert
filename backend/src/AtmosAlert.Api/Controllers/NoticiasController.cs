using AtmosAlert.Application.UseCases;
using AtmosAlert.Domain.Entities;
using Microsoft.AspNetCore.Mvc;

namespace AtmosAlert.Api.Controllers;

[ApiController]
[Route("api/noticias")]
public sealed class NoticiasController(ConsultarNoticias noticias) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Get(
        [FromQuery] string? tema,
        [FromQuery] string? fuente,
        [FromQuery] string? zona,
        [FromQuery] int pagina = 1,
        [FromQuery] int limite = 12,
        CancellationToken ct = default)
    {
        var r = await noticias.EjecutarAsync(tema, fuente, zona, pagina, limite, ct);

        return Ok(new
        {
            estado = r.Estado switch
            {
                EstadoNoticias.Ok => "ok",
                EstadoNoticias.CacheRespaldo => "cache_respaldo",
                _ => "no_disponible",
            },
            noticias = r.Noticias.Select(n => new
            {
                id = n.Id,
                titulo = n.Titulo,
                descripcion = n.Descripcion,
                enlace = n.Enlace,
                fuente = n.Fuente,
                fuenteId = n.FuenteId,
                publicadaEn = n.PublicadaEn,
                tema = n.Tema,
                imagenUrl = n.ImagenUrl,
            }),
            total = r.Total,
            pagina = r.Pagina,
            limite = r.Limite,
            fuentesDisponibles = r.FuentesDisponibles,
            temasDisponibles = r.TemasDisponibles,
        });
    }
}

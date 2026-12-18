using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Entities;
using AtmosAlert.Domain.Services;
using Microsoft.Extensions.Logging;

namespace AtmosAlert.Application.UseCases;

public sealed class ConsultarNoticias(INoticiasProvider proveedor, ILogger<ConsultarNoticias> log)
{
    public async Task<ResultadoNoticias> EjecutarAsync(
        string? tema,
        string? fuente,
        string? zona,
        int pagina,
        int limite,
        CancellationToken ct)
    {
        var pag = Math.Max(1, pagina);
        var lim = Math.Clamp(limite, 1, 30);

        try
        {
            var catalogo = await proveedor.ObtenerCatalogoAsync(ct);
            var filtradas = ClasificadorNoticiasClima.Filtrar(catalogo.Noticias, tema, fuente, zona);
            var recorte = filtradas.Skip((pag - 1) * lim).Take(lim).ToList();

            var fuentes = catalogo.Noticias
                .Select(n => n.Fuente)
                .Where(f => !string.IsNullOrWhiteSpace(f))
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .OrderBy(f => f, StringComparer.OrdinalIgnoreCase)
                .ToList();

            var temas = catalogo.Noticias
                .Select(n => n.Tema)
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();

            return new ResultadoNoticias(catalogo.Estado, recorte, filtradas.Count, pag, lim, fuentes, temas);
        }
        catch (Exception e) when (e is not OperationCanceledException || !ct.IsCancellationRequested)
        {
            log.LogWarning(e, "No se pudieron consultar las noticias del clima");
            return new ResultadoNoticias(EstadoNoticias.NoDisponible, [], 0, pag, lim, [], []);
        }
    }
}

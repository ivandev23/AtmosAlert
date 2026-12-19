using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Entities;
using Microsoft.Extensions.Logging;

namespace AtmosAlert.Infrastructure.News;

/// <summary>Publica un catálogo completo de una vez para que las lecturas nunca esperen a la red.</summary>
public sealed class CachedNoticiasProvider(
    INoticiasProvider origen, TimeProvider reloj, int dias = 14, ILogger<CachedNoticiasProvider>? log = null)
    : INoticiasProvider, IActualizadorNoticias
{
    private volatile CatalogoNoticias _actual = new(EstadoNoticias.NoDisponible, []);

    public Task<CatalogoNoticias> ObtenerCatalogoAsync(CancellationToken ct)
    {
        var copia = _actual;
        // El respaldo también caduca si las fuentes llevan varios días sin responder.
        var corte = reloj.GetUtcNow().AddDays(-dias);
        return Task.FromResult(copia with { Noticias = copia.Noticias.Where(n => n.PublicadaEn >= corte).ToArray() });
    }

    public async Task ActualizarAsync(CancellationToken ct)
    {
        try
        {
            var nuevo = await origen.ObtenerCatalogoAsync(ct);
            if (nuevo.Estado == EstadoNoticias.Ok)
            {
                _actual = nuevo;
                return;
            }
        }
        catch (Exception e) when (!ct.IsCancellationRequested)
        {
            log?.LogWarning(e, "No se pudo actualizar el catálogo de noticias");
        }

        var anterior = await ObtenerCatalogoAsync(ct);
        _actual = anterior with
        {
            Estado = anterior.Noticias.Count > 0 ? EstadoNoticias.CacheRespaldo : EstadoNoticias.NoDisponible
        };
    }
}

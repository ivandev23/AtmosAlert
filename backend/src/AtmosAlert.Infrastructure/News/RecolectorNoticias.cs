using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Entities;
using AtmosAlert.Domain.Services;
using Microsoft.Extensions.Logging;

namespace AtmosAlert.Infrastructure.News;

public sealed class OpcionesNoticias
{
    public FuenteNoticiasConfig[] Fuentes { get; init; } = [];
    public string[] Dominios { get; init; } = [];
    public string[] ElNino { get; init; } = [];
    public string[] Eventos { get; init; } = [];
    public string Lugar { get; init; } = "";
    public int Dias { get; init; } = 14;
    public bool UsarGNews { get; init; }
    public string Consulta { get; init; } = "";
}

public sealed class RecolectorNoticias(
    IReadOnlyList<INoticiasProvider> proveedores, OpcionesNoticias opciones,
    MetadatosNoticias metadatos, TimeProvider reloj, ILogger<RecolectorNoticias> log) : INoticiasProvider
{
    public async Task<CatalogoNoticias> ObtenerCatalogoAsync(CancellationToken ct)
    {
        var recibidas = new List<NoticiaClima>();
        var disponible = false;
        foreach (var proveedor in proveedores)
        {
            try
            {
                var catalogo = await proveedor.ObtenerCatalogoAsync(ct);
                if (catalogo.Estado != EstadoNoticias.Ok) continue;
                disponible = true;
                recibidas.AddRange(catalogo.Noticias);
            }
            catch (Exception e) when (!ct.IsCancellationRequested)
            {
                log.LogWarning(e, "No respondió el proveedor {Proveedor}", proveedor.GetType().Name);
            }
        }

        if (!disponible) return new CatalogoNoticias(EstadoNoticias.NoDisponible, []);
        var seleccion = new SeleccionNoticias(opciones.ElNino, opciones.Eventos, opciones.Lugar, opciones.Dias);
        var vigentes = seleccion.Filtrar(recibidas, reloj.GetUtcNow());
        var ordenadas = ClasificadorNoticiasClima.DeduplicarYOrdenar(vigentes).ToArray();
        // Limita la carga sobre los medios y conserva el orden de publicación.
        await Parallel.ForEachAsync(Enumerable.Range(0, ordenadas.Length),
            new ParallelOptions { MaxDegreeOfParallelism = 4, CancellationToken = ct }, async (indice, token) =>
            {
                var noticia = await metadatos.CompletarAsync(ordenadas[indice], token);
                var texto = noticia.Descripcion;
                ordenadas[indice] = noticia with
                {
                    Descripcion = texto.Length > 200 ? texto[..199].TrimEnd() + "…" : texto
                };
            });
        // Si tampoco hay resumen en Open Graph, no inventamos una descripción para la tarjeta.
        var completas = ordenadas.Where(n => !string.IsNullOrWhiteSpace(n.Descripcion)).ToArray();
        return new CatalogoNoticias(EstadoNoticias.Ok, completas);
    }
}

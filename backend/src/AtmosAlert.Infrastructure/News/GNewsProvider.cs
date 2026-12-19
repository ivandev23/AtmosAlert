using System.Net.Http.Json;
using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Entities;

namespace AtmosAlert.Infrastructure.News;

public sealed class GNewsProvider(HttpClient http, string clave, string consulta) : INoticiasProvider
{
    private sealed record Fuente(string Name);
    private sealed record Articulo(string Title, string? Description, string Url, string? Image,
        DateTimeOffset PublishedAt, Fuente Source);
    private sealed record Respuesta(Articulo[] Articles);

    public async Task<CatalogoNoticias> ObtenerCatalogoAsync(CancellationToken ct)
    {
        using var solicitud = new HttpRequestMessage(HttpMethod.Get,
            $"https://gnews.io/api/v4/search?lang=es&max=10&q={Uri.EscapeDataString(consulta)}");
        solicitud.Headers.Add("X-Api-Key", clave);
        using var respuesta = await http.SendAsync(solicitud, ct);
        respuesta.EnsureSuccessStatusCode();
        var datos = await respuesta.Content.ReadFromJsonAsync<Respuesta>(ct);
        var noticias = datos!.Articles.Select(a => new NoticiaClima(
            RssNoticiasProvider.HashId(a.Url), a.Title, RssNoticiasProvider.LimpiarHtml(a.Description ?? ""),
            a.Url, a.Source.Name, "gnews", a.PublishedAt, "general", a.Image)).ToList();
        return new CatalogoNoticias(EstadoNoticias.Ok, noticias);
    }
}

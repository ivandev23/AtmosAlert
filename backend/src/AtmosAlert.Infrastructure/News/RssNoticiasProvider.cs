using System.Globalization;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Xml.Linq;
using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Entities;
using AtmosAlert.Domain.Services;
using Microsoft.Extensions.Logging;

namespace AtmosAlert.Infrastructure.News;

public sealed record FuenteNoticiasConfig(string Id, string Nombre, string Url);

/// <summary>
/// Recopila y normaliza feeds RSS meteorológicos configurados tolerando fallos parciales.
/// </summary>
public sealed partial class RssNoticiasProvider(
    HttpClient http,
    IReadOnlyList<FuenteNoticiasConfig> fuentes,
    ILogger<RssNoticiasProvider> log) : INoticiasProvider
{
    public async Task<CatalogoNoticias> ObtenerCatalogoAsync(CancellationToken ct)
    {
        if (fuentes.Count == 0)
            return new CatalogoNoticias(EstadoNoticias.Ok, []);

        var exitos = 0;
        var recolectadas = new List<NoticiaClima>();

        var tareas = fuentes.Select(f => ConsultarFuenteAsync(f, ct));
        var resultados = await Task.WhenAll(tareas);

        foreach (var (ok, lista) in resultados)
        {
            if (ok) exitos++;
            recolectadas.AddRange(lista);
        }

        if (exitos == 0)
            throw new HttpRequestException("Ninguna fuente RSS de noticias respondió correctamente.");

        return new CatalogoNoticias(EstadoNoticias.Ok, recolectadas);
    }

    private async Task<(bool Ok, List<NoticiaClima> Lista)> ConsultarFuenteAsync(FuenteNoticiasConfig fuente, CancellationToken ct)
    {
        try
        {
            using var req = new HttpRequestMessage(HttpMethod.Get, fuente.Url);
            req.Headers.Accept.ParseAdd("application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8");
            using var resp = await http.SendAsync(req, ct);
            resp.EnsureSuccessStatusCode();

            var xml = await resp.Content.ReadAsStringAsync(ct);
            return (true, ParsearRss(xml, fuente));
        }
        catch (Exception e) when (e is not OperationCanceledException || !ct.IsCancellationRequested)
        {
            log.LogWarning(e, "Falló la fuente de noticias {Fuente} ({Url})", fuente.Nombre, fuente.Url);
            return (false, []);
        }
    }

    internal static List<NoticiaClima> ParsearRss(string xml, FuenteNoticiasConfig fuente)
    {
        var doc = XDocument.Parse(xml, LoadOptions.None);
        var idioma = doc.Descendants("language").FirstOrDefault()?.Value;
        if (!string.IsNullOrWhiteSpace(idioma) && !idioma.StartsWith("es", StringComparison.OrdinalIgnoreCase))
            return [];
        var items = doc.Descendants().Where(e => e.Name.LocalName == "item");
        var salida = new List<NoticiaClima>();

        foreach (var item in items)
        {
            var tituloRaw = TextoHijo(item, "title");
            var enlace = TextoHijo(item, "link");
            if (string.IsNullOrWhiteSpace(tituloRaw) || string.IsNullOrWhiteSpace(enlace))
                continue;

            var sourceEl = item.Elements().FirstOrDefault(e => e.Name.LocalName == "source");
            var nombreFuente = !string.IsNullOrWhiteSpace(sourceEl?.Value)
                ? sourceEl.Value.Trim()
                : fuente.Nombre;

            var titulo = LimpiarTitulo(tituloRaw, nombreFuente);
            var contenido = TextoHijo(item, "encoded") ?? "";
            var resumen = TextoHijo(item, "description");
            var descHtml = string.IsNullOrWhiteSpace(resumen) ? contenido : resumen;
            var descripcion = LimpiarHtml(descHtml);
            if (descripcion.StartsWith(titulo, StringComparison.OrdinalIgnoreCase))
                descripcion = descripcion[titulo.Length..].Trim();

            var imagen = ExtraerImagen(item, descHtml) ?? ExtraerImagen(item, contenido);
            if (descripcion.Length > 240) descripcion = descripcion[..240];
            var fecha = ParsearFecha(TextoHijo(item, "pubDate") ?? TextoHijo(item, "updated"));
            if (fecha == DateTimeOffset.MinValue) continue;
            var tema = ClasificadorNoticiasClima.ClasificarTema(titulo, descripcion);

            salida.Add(new NoticiaClima(
                HashId(enlace),
                titulo,
                descripcion,
                enlace.Trim(),
                nombreFuente,
                fuente.Id,
                fecha,
                tema,
                imagen));
        }

        return salida;
    }

    private static string LimpiarTitulo(string titulo, string fuente)
    {
        var t = WebUtility.HtmlDecode(titulo).Trim();
        var sufijo = $" - {fuente}";
        if (t.EndsWith(sufijo, StringComparison.OrdinalIgnoreCase) && t.Length > sufijo.Length + 8)
            return t[..^sufijo.Length].Trim();
        return t;
    }

    internal static string LimpiarHtml(string html)
    {
        if (string.IsNullOrWhiteSpace(html)) return "";
        var sinTags = RegexEtiquetas().Replace(html, " ");
        var dec = WebUtility.HtmlDecode(sinTags);
        return RegexEspacios().Replace(dec, " ").Trim();
    }

    private static string? ExtraerImagen(XElement item, string descHtml)
    {
        foreach (var el in item.Elements())
        {
            var local = el.Name.LocalName;
            if (local is "content" or "thumbnail")
            {
                var url = el.Attribute("url")?.Value;
                if (EsUrlHttpValida(url)) return url;
            }
            if (local == "enclosure")
            {
                var tipo = el.Attribute("type")?.Value ?? "";
                var url = el.Attribute("url")?.Value;
                if (tipo.StartsWith("image/", StringComparison.OrdinalIgnoreCase) && EsUrlHttpValida(url))
                    return url;
            }
        }

        var imgMatch = RegexImgHtml().Match(descHtml);
        if (imgMatch.Success && EsUrlHttpValida(imgMatch.Groups[1].Value))
            return WebUtility.HtmlDecode(imgMatch.Groups[1].Value);

        return null;
    }

    private static bool EsUrlHttpValida(string? url) =>
        !string.IsNullOrWhiteSpace(url)
        && Uri.TryCreate(url.Trim(), UriKind.Absolute, out var uri)
        && uri.Scheme == Uri.UriSchemeHttps;

    private static DateTimeOffset ParsearFecha(string? raw)
    {
        if (!string.IsNullOrWhiteSpace(raw)
            && DateTimeOffset.TryParse(raw.Trim(), CultureInfo.InvariantCulture, DateTimeStyles.AllowWhiteSpaces, out var fecha))
            return fecha.ToUniversalTime();
        return DateTimeOffset.MinValue;
    }

    private static string? TextoHijo(XElement padre, string localName) =>
        padre.Elements().FirstOrDefault(e => e.Name.LocalName == localName)?.Value;

    internal static string HashId(string enlace)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(enlace));
        return Convert.ToHexString(bytes[..8]).ToLowerInvariant();
    }

    [GeneratedRegex(@"<[^>]+>")]
    private static partial Regex RegexEtiquetas();

    [GeneratedRegex(@"\s+")]
    private static partial Regex RegexEspacios();

    [GeneratedRegex(@"<img[^>]+src=[""']([^""']+)[""']", RegexOptions.IgnoreCase)]
    private static partial Regex RegexImgHtml();
}

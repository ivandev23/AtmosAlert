using System.Net;
using System.Text.RegularExpressions;
using AtmosAlert.Domain.Entities;

namespace AtmosAlert.Infrastructure.News;

public sealed partial class MetadatosNoticias(HttpClient http, string[] dominios)
{
    public async Task<NoticiaClima> CompletarAsync(NoticiaClima noticia, CancellationToken ct)
    {
        var imagen = ImagenSegura(noticia.ImagenUrl);
        var descripcion = noticia.Descripcion;
        if ((imagen is null || descripcion.Length == 0)
            && Uri.TryCreate(noticia.Enlace, UriKind.Absolute, out var pagina)
            && pagina.Scheme == "https" && pagina.IsDefaultPort && pagina.UserInfo.Length == 0
            && dominios.Contains(pagina.IdnHost, StringComparer.OrdinalIgnoreCase))
        {
            try
            {
                var html = await http.GetStringAsync(pagina, ct);
                foreach (Match etiqueta in Etiquetas().Matches(html))
                {
                    var propiedad = Propiedad().Match(etiqueta.Value).Groups[1].Value;
                    var valor = Contenido().Match(etiqueta.Value).Groups[2].Value;
                    if (propiedad.Equals("image", StringComparison.OrdinalIgnoreCase) && valor.Length > 0
                        && Uri.TryCreate(pagina, WebUtility.HtmlDecode(valor), out var url))
                        imagen ??= ImagenSegura(url.AbsoluteUri);
                    if (propiedad.Equals("description", StringComparison.OrdinalIgnoreCase) && descripcion.Length == 0)
                        descripcion = RssNoticiasProvider.LimpiarHtml(valor);
                }
            }
            catch (Exception e) when (!ct.IsCancellationRequested &&
                e is HttpRequestException or OperationCanceledException or RegexMatchTimeoutException)
            {
                // Un artículo inaccesible conserva la información publicada en el feed.
            }
        }

        return noticia with { ImagenUrl = imagen, Descripcion = descripcion };
    }

    private static string? ImagenSegura(string? valor) =>
        Uri.TryCreate(valor, UriKind.Absolute, out var url) && url.Scheme == "https" ? url.AbsoluteUri : null;

    [GeneratedRegex("""<meta\s[^>]{1,8192}>""", RegexOptions.IgnoreCase, 200)]
    private static partial Regex Etiquetas();

    [GeneratedRegex("""\s(?:name|property)\s*=\s*['"]og:(image|description)['"]""", RegexOptions.IgnoreCase, 200)]
    private static partial Regex Propiedad();

    [GeneratedRegex("""\scontent\s*=\s*(['"])(.*?)\1""", RegexOptions.IgnoreCase | RegexOptions.Singleline, 200)]
    private static partial Regex Contenido();
}

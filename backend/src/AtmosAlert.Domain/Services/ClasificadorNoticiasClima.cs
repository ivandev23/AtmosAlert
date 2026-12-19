using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;
using AtmosAlert.Domain.Entities;

namespace AtmosAlert.Domain.Services;

/// <summary>
/// Reglas puras para clasificar noticias climáticas por tema, deduplicar entre fuentes y
/// relacionarlas con alertas del NWS.
/// </summary>
public static partial class ClasificadorNoticiasClima
{
    public static readonly IReadOnlyList<string> Temas =
    [
        "el_nino",
        "tormentas",
        "ciclones",
        "calor",
        "inundaciones",
        "invierno",
        "viento",
        "incendios",
        "general",
    ];

    private static readonly (string Tema, Regex Patron)[] ReglasTema =
    [
        ("el_nino", new(@"\b(el nino|la nina|enso|oscilacion del sur)\b", RegexOptions.Compiled)),
        ("ciclones", new(@"\b(huracan|huracanes|hurricane|hurricanes|ciclon|ciclones|cyclone|tifon|typhoon|tormenta tropical|tropical storm|marejada)\b", RegexOptions.Compiled)),
        ("tormentas", new(@"\b(tornado|tornados|tormenta electrica|tormentas electricas|thunderstorm|thunderstorms|granizo|rayos|tormenta severa|tormentas severas|severe storm)\b", RegexOptions.Compiled)),
        ("invierno", new(@"\b(tormenta invernal|tormentas invernales|winter storm|nieve|nevada|nevadas|ventisca|blizzard|helada|heladas|ice storm|congelamiento|hielo|frost|freeze)\b", RegexOptions.Compiled)),
        ("inundaciones", new(@"\b(inundacion|inundaciones|flood|flooding|desbordamiento|creciente|lluvia torrencial|resaca|rip current)\b", RegexOptions.Compiled)),
        ("calor", new(@"\b(ola de calor|calor extremo|heat wave|heat advisory|sequia|drought|alta temperatura|altas temperaturas)\b", RegexOptions.Compiled)),
        ("incendios", new(@"\b(incendio|incendios|wildfire|wildfires|red flag|fuego forestal)\b", RegexOptions.Compiled)),
        ("viento", new(@"\b(viento fuerte|vientos fuertes|rafaga|rafagas|high wind|wind advisory|vendaval|gale)\b", RegexOptions.Compiled)),
    ];

    public static string NormalizarTema(string? tema)
    {
        if (string.IsNullOrWhiteSpace(tema))
            return "";
        var t = QuitarAcentos(tema).Trim().ToLowerInvariant().Replace('-', '_').Replace(' ', '_');
        return Temas.Contains(t) ? t : "";
    }

    public static string ClasificarTema(string titulo, string? descripcion)
    {
        var texto = QuitarAcentos($"{titulo} {descripcion}").ToLowerInvariant();
        foreach (var (tema, patron) in ReglasTema)
        {
            if (patron.IsMatch(texto))
                return tema;
        }
        return "general";
    }

    public static string TemaDesdeEventoAlerta(string? evento, string? categoria)
    {
        var texto = QuitarAcentos($"{evento} {categoria}").ToLowerInvariant();
        if (texto.Contains("tornado", StringComparison.Ordinal) || texto.Contains("thunderstorm", StringComparison.Ordinal) || texto.Contains("tormenta", StringComparison.Ordinal))
            return texto.Contains("invernal", StringComparison.Ordinal) || texto.Contains("winter", StringComparison.Ordinal) ? "invierno" : "tormentas";

        return categoria?.Trim().ToLowerInvariant() switch
        {
            "ciclon" => "ciclones",
            "tornado" or "tormenta" => "tormentas",
            "invierno" => "invierno",
            "inundacion" or "costa" => "inundaciones",
            "calor" => "calor",
            "viento" => "viento",
            "incendio" => "incendios",
            _ => ClasificarTema(evento ?? "", categoria),
        };
    }

    public static IReadOnlyList<NoticiaClima> DeduplicarYOrdenar(IEnumerable<NoticiaClima> noticias)
    {
        var porClave = new Dictionary<string, NoticiaClima>(StringComparer.Ordinal);
        var enlacesVistos = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);

        foreach (var n in noticias)
        {
            var enlaceLimpio = LimpiarEnlace(n.Enlace);
            var claveTitulo = NormalizarTituloClave(n.Titulo);
            var clave = !string.IsNullOrEmpty(claveTitulo) ? claveTitulo : enlaceLimpio;
            if (string.IsNullOrEmpty(clave))
                continue;

            if (!string.IsNullOrEmpty(enlaceLimpio) && enlacesVistos.TryGetValue(enlaceLimpio, out var claveExistente))
                clave = claveExistente;

            if (!porClave.ContainsKey(clave))
                clave = porClave.Keys.FirstOrDefault(k => TitulosSimilares(k, clave)) ?? clave;
            if (!string.IsNullOrEmpty(enlaceLimpio))
                enlacesVistos[enlaceLimpio] = clave;

            if (porClave.TryGetValue(clave, out var actual))
            {
                if (EsMejor(n, actual))
                    porClave[clave] = n;
            }
            else
            {
                porClave[clave] = n;
            }
        }

        return porClave.Values
            .OrderByDescending(n => n.PublicadaEn)
            .ThenBy(n => n.Titulo, StringComparer.OrdinalIgnoreCase)
            .ToList();
    }

    public static IReadOnlyList<NoticiaClima> Filtrar(
        IReadOnlyList<NoticiaClima> todas,
        string? tema,
        string? fuente,
        string? zona)
    {
        IEnumerable<NoticiaClima> consulta = todas;

        var temaNorm = NormalizarTema(tema);
        if (tema == "eventos_extremos")
            consulta = consulta.Where(n => n.Tema is not ("general" or "el_nino"));
        else if (!string.IsNullOrEmpty(temaNorm) && temaNorm != "todos")
            consulta = consulta.Where(n => string.Equals(n.Tema, temaNorm, StringComparison.OrdinalIgnoreCase));

        if (!string.IsNullOrWhiteSpace(fuente))
        {
            var f = fuente.Trim();
            consulta = consulta.Where(n =>
                string.Equals(n.Fuente, f, StringComparison.OrdinalIgnoreCase)
                || string.Equals(n.FuenteId, f, StringComparison.OrdinalIgnoreCase));
        }

        var lista = consulta.ToList();
        if (string.IsNullOrWhiteSpace(zona))
            return lista;

        var tokensZona = QuitarAcentos(zona)
            .ToLowerInvariant()
            .Split([';', ',', '/', '-', ' '], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Where(t => t.Length >= 4)
            .Distinct()
            .ToList();

        if (tokensZona.Count == 0)
            return lista;

        // Prioriza noticias que mencionen la zona afectada sin ocultar el resto del tema.
        return lista
            .OrderByDescending(n => ContarCoincidenciasZona(n, tokensZona))
            .ThenByDescending(n => n.PublicadaEn)
            .ToList();
    }

    private static int ContarCoincidenciasZona(NoticiaClima n, List<string> tokens)
    {
        var texto = QuitarAcentos($"{n.Titulo} {n.Descripcion}").ToLowerInvariant();
        var hits = 0;
        foreach (var tok in tokens)
        {
            if (texto.Contains(tok, StringComparison.Ordinal))
                hits++;
        }
        return hits;
    }

    private static bool EsMejor(NoticiaClima candidata, NoticiaClima actual)
    {
        if (candidata.ImagenUrl is not null && actual.ImagenUrl is null) return true;
        if (candidata.ImagenUrl is null && actual.ImagenUrl is not null) return false;
        if (candidata.Descripcion.Length > actual.Descripcion.Length + 20) return true;
        return candidata.PublicadaEn > actual.PublicadaEn;
    }

    private static string LimpiarEnlace(string enlace)
    {
        if (string.IsNullOrWhiteSpace(enlace)) return "";
        if (!Uri.TryCreate(enlace.Trim(), UriKind.Absolute, out var uri))
            return enlace.Trim();

        // Solo se normaliza la clave de comparación. El enlace del medio se conserva intacto.
        var builder = new UriBuilder(uri) { Fragment = "", Path = uri.AbsolutePath.TrimEnd('/') };
        if (!string.IsNullOrEmpty(uri.Query))
        {
            var pares = uri.Query.TrimStart('?')
                .Split('&', StringSplitOptions.RemoveEmptyEntries)
                .Where(q => !q.StartsWith("utm_", StringComparison.OrdinalIgnoreCase)
                            && !q.StartsWith("oc=", StringComparison.OrdinalIgnoreCase));
            builder.Query = string.Join('&', pares.Order(StringComparer.Ordinal));
        }
        return builder.Uri.ToString().TrimEnd('/');
    }

    private static bool TitulosSimilares(string a, string b)
    {
        // Evita agrupar titulares breves que solo comparten el tipo de alerta.
        var palabras = a.Split(' ').ToHashSet();
        if (palabras.Count < 6) return false;
        var otras = b.Split(' ').ToHashSet();
        return palabras.Intersect(otras).Count() >= 0.85 * Math.Max(palabras.Count, otras.Count);
    }

    private static string NormalizarTituloClave(string titulo)
    {
        if (string.IsNullOrWhiteSpace(titulo)) return "";
        var sinMedio = RegexSufijoMedio().Replace(titulo.Trim(), "");
        var sinAcentos = QuitarAcentos(sinMedio).ToLowerInvariant();
        return RegexNoAlfaNum().Replace(sinAcentos, " ").Trim();
    }

    private static string QuitarAcentos(string texto)
    {
        var norm = texto.Normalize(NormalizationForm.FormD);
        var sb = new StringBuilder(norm.Length);
        foreach (var c in norm)
        {
            if (CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark)
                sb.Append(c);
        }
        return sb.ToString().Normalize(NormalizationForm.FormC);
    }

    [GeneratedRegex(@"\s+[-–|]\s+[^-–|]{2,45}$")]
    private static partial Regex RegexSufijoMedio();

    [GeneratedRegex(@"[^a-z0-9]+")]
    private static partial Regex RegexNoAlfaNum();
}

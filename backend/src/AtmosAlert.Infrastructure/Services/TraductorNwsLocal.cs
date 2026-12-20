using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using AtmosAlert.Application.Ports;

namespace AtmosAlert.Infrastructure.Services;

/// <summary>
/// Adaptador por defecto de <see cref="ITraductorTexto"/>: prueba el endpoint LibreTranslate configurado y luego
/// MyMemory, preservando los encabezados del NWS; expone reglas locales para cuando ambos proveedores fallen.
/// </summary>
public sealed partial class TraductorNwsTextoProvider(
    HttpClient? http = null,
    string? endpointExterno = null,
    string? emailMyMemory = null) : ITraductorTexto
{
    private static readonly (Regex Patron, string Reemplazo)[] Reglas =
    [
        // Encabezados típicos de boletines NWS
        (new Regex(@"\*\s*WHAT\.{0,3}", RegexOptions.IgnoreCase | RegexOptions.Compiled), "• Qué está ocurriendo: "),
        (new Regex(@"\*\s*WHERE\.{0,3}", RegexOptions.IgnoreCase | RegexOptions.Compiled), "• Dónde: "),
        (new Regex(@"\*\s*WHEN\.{0,3}", RegexOptions.IgnoreCase | RegexOptions.Compiled), "• Cuándo: "),
        (new Regex(@"\*\s*IMPACTS?\.{0,3}", RegexOptions.IgnoreCase | RegexOptions.Compiled), "• Impactos: "),
        (new Regex(@"\*\s*ADDITIONAL DETAILS\.{0,3}", RegexOptions.IgnoreCase | RegexOptions.Compiled), "• Detalles adicionales: "),
        (new Regex(@"PRECAUTIONARY\s*/?\s*PREPAREDNESS ACTIONS\.{0,3}", RegexOptions.IgnoreCase | RegexOptions.Compiled), "Medidas de precaución y preparación:"),

        // Frases frecuentes de instrucciones y descripciones del NWS
        (new Regex(@"\bTurn around,\s*don'?t drown\b", RegexOptions.IgnoreCase | RegexOptions.Compiled), "Da la vuelta, no intentes cruzar zonas inundadas"),
        (new Regex(@"\bMove to higher ground immediately\b", RegexOptions.IgnoreCase | RegexOptions.Compiled), "Trasládate a una zona alta de inmediato"),
        (new Regex(@"\bSeek shelter immediately\b", RegexOptions.IgnoreCase | RegexOptions.Compiled), "Busca refugio de inmediato"),
        (new Regex(@"\bTake cover now\b", RegexOptions.IgnoreCase | RegexOptions.Compiled), "Ponte a resguardo ahora"),
        (new Regex(@"\bStay indoors\b", RegexOptions.IgnoreCase | RegexOptions.Compiled), "Permanece bajo techo"),
        (new Regex(@"\bAvoid unnecessary travel\b", RegexOptions.IgnoreCase | RegexOptions.Compiled), "Evita viajes innecesarios"),
        (new Regex(@"\bSlow down and use caution while driving\b", RegexOptions.IgnoreCase | RegexOptions.Compiled), "Reduce la velocidad y conduce con extrema precaución"),
        (new Regex(@"\bExpect(?:\s+periods\s+of)?\b\s*", RegexOptions.IgnoreCase | RegexOptions.Compiled), "Se esperan "),
        (new Regex(@"\bHeavy rain\b", RegexOptions.IgnoreCase | RegexOptions.Compiled), "Lluvias intensas"),
        (new Regex(@"\bFlash flooding\b", RegexOptions.IgnoreCase | RegexOptions.Compiled), "Inundaciones repentinas"),
        (new Regex(@"\bFlooding\b", RegexOptions.IgnoreCase | RegexOptions.Compiled), "Inundaciones"),
        (new Regex(@"\bHeavy snow expected\b", RegexOptions.IgnoreCase | RegexOptions.Compiled), "Se esperan nevadas intensas"),
        (new Regex(@"\bHeavy snow\b", RegexOptions.IgnoreCase | RegexOptions.Compiled), "Nieve intensa"),
        (new Regex(@"\bTotal snow accumulations?\s+between\s+(\d+(?:\.\d+)?)\s+and\s+(\d+(?:\.\d+)?)\s+inches?\b", RegexOptions.IgnoreCase | RegexOptions.Compiled), "Acumulaciones totales de nieve entre $1 y $2 pulgadas"),
        (new Regex(@"\bWind gusts(?:\s+as\s+high\s+as|\s+up\s+to)?\b\s*", RegexOptions.IgnoreCase | RegexOptions.Compiled), "Ráfagas de viento de hasta "),
        (new Regex(@"\bSustained winds?\b", RegexOptions.IgnoreCase | RegexOptions.Compiled), "Vientos sostenidos"),
        (new Regex(@"\bDense fog\b", RegexOptions.IgnoreCase | RegexOptions.Compiled), "Niebla densa"),
        (new Regex(@"\bLow visibility\b", RegexOptions.IgnoreCase | RegexOptions.Compiled), "Baja visibilidad"),
        (new Regex(@"\bSnow accumulations?\b", RegexOptions.IgnoreCase | RegexOptions.Compiled), "Acumulación de nieve"),
        (new Regex(@"\bIce accumulations?\b", RegexOptions.IgnoreCase | RegexOptions.Compiled), "Acumulación de hielo"),
        (new Regex(@"\bDamaging winds\b", RegexOptions.IgnoreCase | RegexOptions.Compiled), "Vientos dañinos"),
        (new Regex(@"\bDangerous heat\b", RegexOptions.IgnoreCase | RegexOptions.Compiled), "Calor peligroso"),
        (new Regex(@"\bPower outages are possible\b", RegexOptions.IgnoreCase | RegexOptions.Compiled), "Son posibles cortes del suministro eléctrico"),
        (new Regex(@"\bTree limbs could be blown down\b", RegexOptions.IgnoreCase | RegexOptions.Compiled), "Podrían caer ramas de árboles"),
        (new Regex(@"\bDowned trees and power lines\b", RegexOptions.IgnoreCase | RegexOptions.Compiled), "Árboles caídos y cables eléctricos"),
        (new Regex(@"\bTravel could be very difficult\b", RegexOptions.IgnoreCase | RegexOptions.Compiled), "Desplazarse podría ser muy difícil"),
        (new Regex(@"\bissued\b", RegexOptions.IgnoreCase | RegexOptions.Compiled), "emitida"),
        (new Regex(@"\buntil\b", RegexOptions.IgnoreCase | RegexOptions.Compiled), "hasta"),
        (new Regex(@"\bthrough\b", RegexOptions.IgnoreCase | RegexOptions.Compiled), "durante"),
    ];

    private const int MaxCaracteresMyMemory = 420;
    private const string EndpointMyMemory = "https://api.mymemory.translated.net/get";

    private static readonly (Regex Patron, string PrefijoEs)[] EncabezadosNws =
    [
        (new Regex(@"^\*\s*WHAT\.{2,}\s*", RegexOptions.IgnoreCase | RegexOptions.Compiled), "• Qué está ocurriendo: "),
        (new Regex(@"^\*\s*WHERE\.{2,}\s*", RegexOptions.IgnoreCase | RegexOptions.Compiled), "• Dónde: "),
        (new Regex(@"^\*\s*WHEN\.{2,}\s*", RegexOptions.IgnoreCase | RegexOptions.Compiled), "• Cuándo: "),
        (new Regex(@"^\*\s*IMPACTS?\.{2,}\s*", RegexOptions.IgnoreCase | RegexOptions.Compiled), "• Impactos: "),
        (new Regex(@"^\*\s*ADDITIONAL DETAILS\.{2,}\s*", RegexOptions.IgnoreCase | RegexOptions.Compiled), "• Detalles adicionales: "),
        (new Regex(@"^(?:\*\s*)?PRECAUTIONARY/PREPAREDNESS ACTIONS\.{2,}\s*", RegexOptions.IgnoreCase | RegexOptions.Compiled), "Medidas de precaución y preparación: "),
    ];

    public async Task<string> TraducirAsync(string textoEn, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(textoEn))
            return textoEn;

        if (http is not null && !string.IsNullOrWhiteSpace(endpointExterno))
        {
            try
            {
                return await TraducirConEndpointExternoAsync(textoEn, ct);
            }
            catch (Exception ex) when (EsFalloProveedor(ex, ct))
            {
                try
                {
                    return await TraducirConMyMemoryAsync(textoEn, ct);
                }
                catch (Exception falloMyMemory) when (EsFalloProveedor(falloMyMemory, ct))
                {
                    try
                    {
                        return await TraducirConGoogleAsync(textoEn, ct);
                    }
                    catch (Exception falloGoogle) when (EsFalloProveedor(falloGoogle, ct))
                    {
                        throw new AggregateException(
                            "Fallaron los proveedores de traducción.",
                            ex,
                            falloMyMemory,
                            falloGoogle);
                    }
                }
            }
        }

        if (http is not null)
        {
            try
            {
                return await TraducirConMyMemoryAsync(textoEn, ct);
            }
            catch (Exception ex) when (EsFalloProveedor(ex, ct))
            {
                try
                {
                    return await TraducirConGoogleAsync(textoEn, ct);
                }
                catch (Exception falloGoogle) when (EsFalloProveedor(falloGoogle, ct))
                {
                    throw new AggregateException("Fallaron los proveedores de traducción.", ex, falloGoogle);
                }
            }
        }

        return TraducirLocal(textoEn);
    }

    public string TraducirLocal(string textoEn)
    {
        if (string.IsNullOrWhiteSpace(textoEn))
            return textoEn;

        var resultado = textoEn;
        foreach (var (patron, reemplazo) in Reglas)
            resultado = patron.Replace(resultado, reemplazo);

        return resultado;
    }

    private async Task<string> TraducirConEndpointExternoAsync(string textoEn, CancellationToken ct)
    {
        using var resp = await http!.PostAsJsonAsync(endpointExterno, new
        {
            q = textoEn,
            source = "en",
            target = "es",
            format = "text",
        }, ct);
        resp.EnsureSuccessStatusCode();
        var doc = await resp.Content.ReadFromJsonAsync<JsonElement>(cancellationToken: ct);
        if (doc.TryGetProperty("translatedText", out var prop)
            && prop.ValueKind == JsonValueKind.String
            && !string.IsNullOrWhiteSpace(prop.GetString()))
        {
            return prop.GetString()!;
        }

        throw new InvalidOperationException("Respuesta inesperada del endpoint de traducción configurado.");
    }

    private static bool EsFalloProveedor(Exception ex, CancellationToken ct) =>
        !ct.IsCancellationRequested
        && ex is (HttpRequestException
            or OperationCanceledException
            or JsonException
            or InvalidOperationException
            or UriFormatException);

    private async Task<string> TraducirConMyMemoryAsync(string textoEn, CancellationToken ct)
    {
        var bloques = textoEn.Split("\n\n", StringSplitOptions.None);
        var traducidos = new string[bloques.Length];

        for (var i = 0; i < bloques.Length; i++)
        {
            var bloque = bloques[i];
            if (string.IsNullOrWhiteSpace(bloque))
            {
                traducidos[i] = bloque;
                continue;
            }

            var (prefijo, cuerpo) = ExtraerEncabezado(bloque.Trim());
            if (string.IsNullOrWhiteSpace(cuerpo))
            {
                traducidos[i] = prefijo.TrimEnd();
                continue;
            }

            var segmentos = DividirEnSegmentos(cuerpo, MaxCaracteresMyMemory);
            var partes = new List<string>(segmentos.Count);
            foreach (var segmento in segmentos)
                partes.Add(await ConsultarMyMemoryAsync(segmento, ct));

            var cuerpoEs = string.Join(" ", partes);
            traducidos[i] = string.IsNullOrEmpty(prefijo)
                ? cuerpoEs
                : $"{prefijo}{cuerpoEs}";
        }

        return string.Join("\n\n", traducidos);
    }

    private async Task<string> ConsultarMyMemoryAsync(string segmento, CancellationToken ct)
    {
        var parametros = $"q={Uri.EscapeDataString(segmento)}&langpair=en|es";
        if (!string.IsNullOrWhiteSpace(emailMyMemory))
            parametros += $"&de={Uri.EscapeDataString(emailMyMemory.Trim())}";

        var url = $"{EndpointMyMemory}?{parametros}";
        using var resp = await http!.GetAsync(url, ct);
        resp.EnsureSuccessStatusCode();

        var doc = await resp.Content.ReadFromJsonAsync<JsonElement>(cancellationToken: ct);
        if (doc.TryGetProperty("quotaFinished", out var quota) && quota.ValueKind == JsonValueKind.True)
            throw new InvalidOperationException("Cuota diaria del proveedor de traducción agotada.");

        if (doc.TryGetProperty("responseStatus", out var status)
            && status.ValueKind == JsonValueKind.Number
            && status.TryGetInt32(out var code)
            && code != 200)
        {
            throw new HttpRequestException($"El proveedor de traducción devolvió estado {code}.");
        }

        if (doc.TryGetProperty("responseData", out var data)
            && data.TryGetProperty("translatedText", out var prop)
            && prop.ValueKind == JsonValueKind.String)
        {
            var texto = prop.GetString();
            if (!string.IsNullOrWhiteSpace(texto))
            {
                var decodificado = WebUtility.HtmlDecode(texto.Trim());
                if (!PareceSinTraducir(segmento, decodificado))
                    return decodificado;
            }
        }

        throw new InvalidOperationException("Respuesta inesperada del proveedor de traducción.");
    }

    private async Task<string> TraducirConGoogleAsync(string textoEn, CancellationToken ct)
    {
        var bloques = textoEn.Split("\n\n", StringSplitOptions.None);
        var traducidos = new string[bloques.Length];

        for (var i = 0; i < bloques.Length; i++)
        {
            var bloque = bloques[i];
            if (string.IsNullOrWhiteSpace(bloque))
            {
                traducidos[i] = bloque;
                continue;
            }

            var (prefijo, cuerpo) = ExtraerEncabezado(bloque.Trim());
            if (string.IsNullOrWhiteSpace(cuerpo))
            {
                traducidos[i] = prefijo.TrimEnd();
                continue;
            }

            var segmentos = DividirEnSegmentos(cuerpo, 900);
            var partes = new List<string>(segmentos.Count);
            foreach (var segmento in segmentos)
                partes.Add(await ConsultarGoogleAsync(segmento, ct));

            var cuerpoEs = string.Join(" ", partes);
            traducidos[i] = string.IsNullOrEmpty(prefijo) ? cuerpoEs : $"{prefijo}{cuerpoEs}";
        }

        return string.Join("\n\n", traducidos);
    }

    private async Task<string> ConsultarGoogleAsync(string segmento, CancellationToken ct)
    {
        var url = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=es&dt=t&q=" + Uri.EscapeDataString(segmento);
        using var resp = await http!.GetAsync(url, ct);
        resp.EnsureSuccessStatusCode();

        await using var stream = await resp.Content.ReadAsStreamAsync(ct);
        using var doc = await JsonDocument.ParseAsync(stream, cancellationToken: ct);
        if (doc.RootElement.ValueKind != JsonValueKind.Array || doc.RootElement.GetArrayLength() == 0)
            throw new InvalidOperationException("Respuesta inesperada del proveedor de traducción.");

        var partes = doc.RootElement[0];
        if (partes.ValueKind != JsonValueKind.Array)
            throw new InvalidOperationException("Respuesta inesperada del proveedor de traducción.");

        var sb = new StringBuilder();
        foreach (var parte in partes.EnumerateArray())
        {
            if (parte.ValueKind == JsonValueKind.Array && parte.GetArrayLength() > 0 && parte[0].ValueKind == JsonValueKind.String)
                sb.Append(parte[0].GetString());
        }

        var texto = sb.ToString().Trim();
        if (string.IsNullOrWhiteSpace(texto) || PareceSinTraducir(segmento, texto))
            throw new InvalidOperationException("El proveedor de traducción no devolvió una traducción utilizable.");
        return texto;
    }

    private static bool PareceSinTraducir(string original, string traducido)
    {
        var o = NormalizarComparacion(original);
        var t = NormalizarComparacion(traducido);
        return o.Length >= 40 && string.Equals(o, t, StringComparison.Ordinal);
    }

    private static string NormalizarComparacion(string texto) =>
        RegexEspacios().Replace(texto.Trim().ToLowerInvariant(), " ");

    [GeneratedRegex(@"\s+")]
    private static partial Regex RegexEspacios();

    private static (string Prefijo, string Cuerpo) ExtraerEncabezado(string bloque)
    {
        foreach (var (patron, prefijoEs) in EncabezadosNws)
        {
            var match = patron.Match(bloque);
            if (match.Success)
                return (prefijoEs, bloque[match.Length..].Trim());
        }

        if (bloque.StartsWith("• ", StringComparison.Ordinal))
        {
            var idx = bloque.IndexOf(':', StringComparison.Ordinal);
            if (idx > 0 && idx < 40)
                return (bloque[..(idx + 1)] + " ", bloque[(idx + 1)..].Trim());
        }

        return ("", bloque);
    }

    private static List<string> DividirEnSegmentos(string texto, int max)
    {
        var limpio = Regex.Replace(texto, @"\s+", " ").Trim();
        var lista = new List<string>();
        var inicio = 0;

        while (inicio < limpio.Length)
        {
            var restante = limpio.Length - inicio;
            if (restante <= max)
            {
                lista.Add(limpio[inicio..]);
                break;
            }

            var corte = limpio.LastIndexOf(". ", inicio + max, max, StringComparison.Ordinal);
            if (corte > inicio)
            {
                corte += 1;
            }
            else
            {
                corte = limpio.LastIndexOf(' ', inicio + max, max);
                if (corte <= inicio)
                    corte = inicio + max;
            }

            lista.Add(limpio[inicio..corte].Trim());
            inicio = corte;
            while (inicio < limpio.Length && limpio[inicio] == ' ')
                inicio++;
        }

        return lista;
    }
}

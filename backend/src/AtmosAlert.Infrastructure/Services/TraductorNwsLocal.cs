using System.Net.Http.Json;
using System.Text.Json;
using System.Text.RegularExpressions;
using AtmosAlert.Application.Ports;

namespace AtmosAlert.Infrastructure.Services;

/// <summary>
/// Adaptador por defecto de <see cref="ITraductorTexto"/>: si se configura un endpoint externo compatible con
/// LibreTranslate (<c>Traduccion:Endpoint</c>) lo consulta por HTTP; en caso contrario traduce frases y encabezados
/// meteorológicos del NWS de forma determinista sin costo ni salida a internet.
/// </summary>
public sealed class TraductorNwsTextoProvider(HttpClient? http = null, string? endpointExterno = null) : ITraductorTexto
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
        (new Regex(@"\bExpect(?:\s+periods\s+of)?\b", RegexOptions.IgnoreCase | RegexOptions.Compiled), "Se esperan"),
        (new Regex(@"\bHeavy rain\b", RegexOptions.IgnoreCase | RegexOptions.Compiled), "Lluvias intensas"),
        (new Regex(@"\bFlooding\b", RegexOptions.IgnoreCase | RegexOptions.Compiled), "Inundaciones"),
        (new Regex(@"\bFlash flooding\b", RegexOptions.IgnoreCase | RegexOptions.Compiled), "Inundaciones repentinas"),
        (new Regex(@"\bWind gusts(?:\s+as\s+high\s+as|\s+up\s+to)?\b", RegexOptions.IgnoreCase | RegexOptions.Compiled), "Ráfagas de viento de hasta"),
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
        (new Regex(@"\bissued\b", RegexOptions.IgnoreCase | RegexOptions.Compiled), "emitida"),
        (new Regex(@"\buntil\b", RegexOptions.IgnoreCase | RegexOptions.Compiled), "hasta"),
        (new Regex(@"\bthrough\b", RegexOptions.IgnoreCase | RegexOptions.Compiled), "durante"),
    ];

    public async Task<string> TraducirAsync(string textoEn, CancellationToken ct)
    {
        if (http is not null && !string.IsNullOrWhiteSpace(endpointExterno))
        {
            using var resp = await http.PostAsJsonAsync(endpointExterno, new
            {
                q = textoEn,
                source = "en",
                target = "es",
                format = "text",
            }, ct);
            resp.EnsureSuccessStatusCode();
            var doc = await resp.Content.ReadFromJsonAsync<JsonElement>(cancellationToken: ct);
            if (doc.TryGetProperty("translatedText", out var prop) && prop.ValueKind == JsonValueKind.String)
                return prop.GetString() ?? textoEn;
        }

        var resultado = textoEn;
        foreach (var (patron, reemplazo) in Reglas)
            resultado = patron.Replace(resultado, reemplazo);

        return resultado;
    }
}

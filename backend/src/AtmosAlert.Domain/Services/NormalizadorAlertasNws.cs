using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace AtmosAlert.Domain.Services;

/// <summary>
/// Limpia boletines oficiales del NWS (mayúsculas sostenidas y saltos de línea duros) y añade
/// equivalencias métricas / imperiales cuando aparecen unidades en el texto.
/// </summary>
public static partial class NormalizadorAlertasNws
{
    public static string NormalizarTexto(string? texto)
    {
        if (string.IsNullOrWhiteSpace(texto)) return "";

        var unificado = texto.Replace("\r\n", "\n").Replace('\r', '\n').Trim();
        var parrafosBrutos = RegexSaltosMultiples().Split(unificado);
        var parrafos = new List<string>(parrafosBrutos.Length);

        foreach (var p in parrafosBrutos)
        {
            var linea = RegexEspaciosEnLinea().Replace(p.Replace('\n', ' '), " ").Trim();
            if (linea.Length == 0) continue;

            if (EsMayormenteMayusculas(linea))
                linea = ACapitalizacionOracion(linea);

            parrafos.Add(linea);
        }

        return string.Join("\n\n", parrafos);
    }

    public static string ConvertirUnidades(string texto)
    {
        if (string.IsNullOrWhiteSpace(texto)) return texto;

        var resultado = RegexMph().Replace(texto, m =>
        {
            if (m.Value.Contains("km/h", StringComparison.OrdinalIgnoreCase)) return m.Value;
            var v = double.Parse(m.Groups[1].Value, CultureInfo.InvariantCulture);
            var kmh = Math.Round(v * 1.60934);
            return $"{m.Value} ({kmh:0} km/h)";
        });

        resultado = RegexPulgadas().Replace(resultado, m =>
        {
            var v = double.Parse(m.Groups[1].Value, CultureInfo.InvariantCulture);
            var mm = Math.Round(v * 25.4);
            return $"{m.Value} ({mm:0} mm)";
        });

        resultado = RegexFahrenheit().Replace(resultado, m =>
        {
            var f = double.Parse(m.Groups[1].Value, CultureInfo.InvariantCulture);
            var c = Math.Round((f - 32.0) * 5.0 / 9.0);
            return $"{m.Value} ({c:0} °C)";
        });

        return resultado;
    }

    private static bool EsMayormenteMayusculas(string texto)
    {
        var letras = 0;
        var mayusculas = 0;
        foreach (var ch in texto)
        {
            if (!char.IsLetter(ch)) continue;
            letras++;
            if (char.IsUpper(ch)) mayusculas++;
        }
        return letras >= 8 && mayusculas >= letras * 0.7;
    }

    private static string ACapitalizacionOracion(string texto)
    {
        var sb = new StringBuilder(texto.Length);
        var inicioOracion = true;
        foreach (var ch in texto)
        {
            if (inicioOracion && char.IsLetter(ch))
            {
                sb.Append(char.ToUpper(ch, CultureInfo.InvariantCulture));
                inicioOracion = false;
            }
            else
            {
                sb.Append(char.IsLetter(ch) ? char.ToLower(ch, CultureInfo.InvariantCulture) : ch);
                if (ch is '.' or '!' or '?' or ':') inicioOracion = true;
            }
        }
        // Restaura siglas meteorológicas frecuentes.
        return RegexNwsSigla().Replace(sb.ToString(), "NWS");
    }

    [GeneratedRegex(@"\n\s*\n+")]
    private static partial Regex RegexSaltosMultiples();

    [GeneratedRegex(@"[ \t]+")]
    private static partial Regex RegexEspaciosEnLinea();

    [GeneratedRegex(@"\b(\d+(?:\.\d+)?)\s*mph\b(?!\s*\()", RegexOptions.IgnoreCase)]
    private static partial Regex RegexMph();

    [GeneratedRegex(@"\b(\d+(?:\.\d+)?)\s*(?:pulgadas?|inches|inch|in\.?)\b(?!\s*\()", RegexOptions.IgnoreCase)]
    private static partial Regex RegexPulgadas();

    [GeneratedRegex(@"(-?\d+(?:\.\d+)?)\s*(?:°\s*)?(?:(?:grados|degrees?)\s*(?:de\s*)?)?F(?:ahrenheit)?\b(?!\s*\()", RegexOptions.IgnoreCase)]
    private static partial Regex RegexFahrenheit();

    [GeneratedRegex(@"\bnws\b", RegexOptions.IgnoreCase)]
    private static partial Regex RegexNwsSigla();
}

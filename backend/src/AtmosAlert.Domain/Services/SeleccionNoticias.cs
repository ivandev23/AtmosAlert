using System.Text.RegularExpressions;
using AtmosAlert.Domain.Entities;

namespace AtmosAlert.Domain.Services;

public sealed class SeleccionNoticias(string[] elNino, string[] eventos, string lugar, int dias)
{
    private readonly Regex _fenomenos = CrearPatron(elNino);
    private readonly Regex _eventos = CrearPatron(eventos);
    private readonly Regex? _lugar = string.IsNullOrWhiteSpace(lugar) ? null : CrearPatron([lugar]);

    public IEnumerable<NoticiaClima> Filtrar(IEnumerable<NoticiaClima> noticias, DateTimeOffset ahora)
    {
        var corte = ahora.AddDays(-dias);
        foreach (var n in noticias)
        {
            if (n.PublicadaEn < corte || n.PublicadaEn > ahora
                || !Uri.TryCreate(n.Enlace, UriKind.Absolute, out var url) || url.Scheme is not ("http" or "https"))
                continue;
            if (_lugar is not null && !_lugar.IsMatch($"{n.Titulo} {n.Descripcion}")) continue;

            // Una mención al final de una crónica puede ser incidental.
            var inicio = n.Descripcion[..Math.Min(n.Descripcion.Length, 120)];
            var texto = $"{n.Titulo} {inicio}";
            if (_fenomenos.IsMatch(texto))
                yield return n with { Tema = "el_nino" };
            else if (_eventos.IsMatch(texto))
            {
                var tema = ClasificadorNoticiasClima.ClasificarTema(n.Titulo, inicio);
                yield return n with { Tema = tema is "general" or "el_nino" ? "tormentas" : tema };
            }
        }
    }

    private static Regex CrearPatron(string[] palabras)
    {
        // ENSO también aparece dentro de palabras como «intenso».
        var opciones = palabras.Where(p => !string.IsNullOrWhiteSpace(p)).Select(p => Regex.Escape(p.Trim()));
        var patron = string.Join("|", opciones);
        return new Regex(patron.Length == 0 ? "(?!)" : $@"\b(?:{patron})\b",
            RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);
    }
}

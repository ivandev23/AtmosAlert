using AtmosAlert.Domain.Services;
using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Domain.Entities;

/// <summary>Nivel de alerta humanitaria de GDACS (impacto esperado en la población).</summary>
public enum NivelAlertaCiclon { Verde, Naranja, Roja }

/// <summary>Posición del ciclón en un aviso. <see cref="Pronostico"/> indica si es una posición futura.</summary>
public sealed record PuntoTrayectoria(
    GeoPoint Punto, DateTimeOffset Fecha, double VientoKmh, double? RafagaKmh, double? PresionHpa, bool Pronostico)
{
    public CategoriaCiclon Categoria => ClasificacionCiclon.Categoria(VientoKmh);
}

public sealed record CiclonTropical(
    string Id,
    string Nombre,
    string Agencia,
    NivelAlertaCiclon Alerta,
    IReadOnlyList<PuntoTrayectoria> Trayectoria,
    IReadOnlyList<GeoPoint> Cono,
    string? UrlReporte)
{
    /// <summary>Última posición observada (no pronosticada).</summary>
    public PuntoTrayectoria? Actual => Trayectoria.Where(p => !p.Pronostico).MaxBy(p => p.Fecha);

    public IEnumerable<PuntoTrayectoria> Observados => Trayectoria.Where(p => !p.Pronostico).OrderBy(p => p.Fecha);

    public IEnumerable<PuntoTrayectoria> Pronosticados => Trayectoria.Where(p => p.Pronostico).OrderBy(p => p.Fecha);

    /// <summary>
    /// Activo si tuvo un aviso observado en las últimas <paramref name="ventana"/> horas, o mientras su
    /// pronóstico oficial siga vigente en el futuro (hasta 6 días, acorde al cono de 5 días).
    /// </summary>
    public bool EstaActivo(DateTimeOffset ahora, TimeSpan ventana) =>
        Actual is { } a
        && a.Fecha <= ahora + TimeSpan.FromHours(1)
        && (ahora - a.Fecha <= ventana
            || (Pronosticados.Any(p => p.Fecha > ahora) && ahora - a.Fecha <= TimeSpan.FromDays(6)));
}

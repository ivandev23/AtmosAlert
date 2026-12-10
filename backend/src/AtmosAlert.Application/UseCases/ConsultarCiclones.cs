using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Entities;

namespace AtmosAlert.Application.UseCases;

public sealed class ConsultarCiclones(ICycloneProvider ciclones)
{
    /// <summary>Un ciclón deja de mostrarse si pasan más de 24 h sin un aviso nuevo.</summary>
    public static readonly TimeSpan Ventana = TimeSpan.FromHours(24);

    public async Task<IReadOnlyList<CiclonTropical>> EjecutarAsync(DateTimeOffset ahora, CancellationToken ct)
    {
        var lista = await ciclones.GetRecientesAsync(ahora, ct);
        return lista
            .Select(c => HastaAhora(c, ahora))
            .Where(c => c.EstaActivo(ahora, Ventana))
            .OrderByDescending(c => c.Actual!.VientoKmh)
            .ToList();
    }

    /// <summary>
    /// Quita los avisos posteriores a <paramref name="ahora"/> (sirve para revisar una fecha pasada).
    /// Si se quitó alguno, el pronóstico ya no corresponde al último aviso y también se quita.
    /// </summary>
    public static CiclonTropical HastaAhora(CiclonTropical c, DateTimeOffset ahora)
    {
        var limite = ahora + TimeSpan.FromHours(1);
        var observados = c.Observados.Where(p => p.Fecha <= limite).ToList();
        if (observados.Count == c.Observados.Count()) return c;
        return c with { Trayectoria = observados, Cono = [] };
    }
}

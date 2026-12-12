using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Domain.Entities;

/// <summary>Límites de una actividad en un lugar favorito. Las temperaturas siempre están en °C.</summary>
public class LimiteFavorito
{
    public Guid LugarFavoritoId { get; set; }
    public Actividad Actividad { get; set; }
    public double LluviaMaximaPct { get; set; }
    public double VientoMaximoKmh { get; set; }
    public double TemperaturaMinimaC { get; set; }
    public double TemperaturaMaximaC { get; set; }
    public double UvMaximo { get; set; }

    public LimitesActividad ALimites() =>
        new(LluviaMaximaPct, VientoMaximoKmh, TemperaturaMinimaC, TemperaturaMaximaC, UvMaximo);

    public static LimiteFavorito De(Actividad actividad, LimitesActividad l) => new()
    {
        Actividad = actividad,
        LluviaMaximaPct = l.LluviaMaximaPct,
        VientoMaximoKmh = l.VientoMaximoKmh,
        TemperaturaMinimaC = l.TemperaturaMinimaC,
        TemperaturaMaximaC = l.TemperaturaMaximaC,
        UvMaximo = l.UvMaximo,
    };
}

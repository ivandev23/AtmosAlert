using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Domain.Services;

public enum Recomendacion { NoConviene, ConPrecaucion, Conviene }

public sealed record ResultadoPuntaje(
    int Puntaje,
    int PuntosLluvia,
    int PuntosTemperatura,
    int PuntosViento,
    int PuntosUv,
    IReadOnlyList<string> Motivos);

public static class MotorPuntaje
{
    public const int PesoLluvia = 40;
    public const int PesoTemperatura = 30;
    public const int PesoViento = 20;
    public const int PesoUv = 10;

    // Distancia fuera del límite a la que el factor llega a 0.
    private const double ToleranciaTemperaturaC = 10;
    private const double ToleranciaVientoKmh = 30;
    private const double ToleranciaUv = 5;

    public static Recomendacion Clasificar(int puntaje, bool hayAlertaVigente)
    {
        if (hayAlertaVigente || puntaje < 50) return Recomendacion.NoConviene;
        return puntaje < 70 ? Recomendacion.ConPrecaucion : Recomendacion.Conviene;
    }

    public static ResultadoPuntaje Calcular(DatosDia dia, LimitesActividad l)
    {
        var motivos = new List<string>();

        // Lluvia: 0 % del exceso en el límite, hasta 100 % de probabilidad.
        var lluvia = Factor(dia.ProbabilidadLluviaPct, l.LluviaMaximaPct, 100 - l.LluviaMaximaPct);
        if (lluvia < 1) motivos.Add($"Probabilidad de lluvia de {Fmt(dia.ProbabilidadLluviaPct)}% (límite {Fmt(l.LluviaMaximaPct)}%).");

        // Temperatura: el peor de los dos extremos del día.
        var exceso = Math.Max(
            Math.Max(0, dia.TemperaturaMaxC - l.TemperaturaMaximaC),
            Math.Max(0, l.TemperaturaMinimaC - dia.TemperaturaMinC));
        var temp = Math.Max(0, 1 - exceso / ToleranciaTemperaturaC);
        if (dia.TemperaturaMaxC > l.TemperaturaMaximaC) motivos.Add($"Máxima de {Fmt(dia.TemperaturaMaxC)} °C (ideal hasta {Fmt(l.TemperaturaMaximaC)} °C).");
        if (dia.TemperaturaMinC < l.TemperaturaMinimaC) motivos.Add($"Mínima de {Fmt(dia.TemperaturaMinC)} °C (ideal desde {Fmt(l.TemperaturaMinimaC)} °C).");

        var viento = Factor(dia.VientoKmh, l.VientoMaximoKmh, ToleranciaVientoKmh);
        if (viento < 1) motivos.Add($"Viento de {Fmt(dia.VientoKmh)} km/h (límite {Fmt(l.VientoMaximoKmh)} km/h).");

        var uv = Factor(dia.Uv, l.UvMaximo, ToleranciaUv);
        if (uv < 1) motivos.Add($"Índice UV de {Fmt(dia.Uv)} (límite {Fmt(l.UvMaximo)}).");

        var pl = (int)Math.Round(lluvia * PesoLluvia);
        var pt = (int)Math.Round(temp * PesoTemperatura);
        var pv = (int)Math.Round(viento * PesoViento);
        var pu = (int)Math.Round(uv * PesoUv);

        if (motivos.Count == 0) motivos.Add("Todas las condiciones están dentro de lo ideal para la actividad.");
        return new ResultadoPuntaje(pl + pt + pv + pu, pl, pt, pv, pu, motivos);
    }

    /// <summary>1 dentro del límite; baja linealmente hasta 0 al superar el límite por la tolerancia.</summary>
    private static double Factor(double valor, double limite, double tolerancia)
    {
        if (valor <= limite) return 1;
        if (tolerancia <= 0) return 0;
        return Math.Max(0, 1 - (valor - limite) / tolerancia);
    }

    private static string Fmt(double v) => Math.Round(v, 1).ToString("0.#", System.Globalization.CultureInfo.InvariantCulture);
}

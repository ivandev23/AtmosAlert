namespace AtmosAlert.Domain.ValueObjects;

public enum Actividad { Correr, Moto, Picnic, Viaje, Ciclismo, Playa, Senderismo }

/// <summary>Condiciones ideales de una actividad. Dentro del límite el factor suma completo.</summary>
public sealed record LimitesActividad(
    double LluviaMaximaPct,
    double VientoMaximoKmh,
    double TemperaturaMinimaC,
    double TemperaturaMaximaC,
    double UvMaximo);

public static class LimitesPorActividad
{
    public static LimitesActividad Para(Actividad actividad) => actividad switch
    {
        Actividad.Correr => new(30, 25, 8, 24, 6),
        Actividad.Moto => new(20, 30, 10, 30, 8),
        Actividad.Picnic => new(15, 20, 16, 30, 7),
        Actividad.Viaje => new(40, 40, 0, 35, 9),
        Actividad.Ciclismo => new(25, 25, 8, 28, 7),
        Actividad.Playa => new(15, 25, 22, 34, 9),
        Actividad.Senderismo => new(25, 30, 5, 26, 7),
        _ => throw new ArgumentOutOfRangeException(nameof(actividad)),
    };

    public static bool TryParse(string? texto, out Actividad actividad)
    {
        actividad = default;
        if (string.IsNullOrWhiteSpace(texto)) return false;
        if (int.TryParse(texto, out _)) return false; // evita aceptar números como enum
        return Enum.TryParse(texto.Trim(), ignoreCase: true, out actividad)
               && Enum.IsDefined(actividad);
    }
}

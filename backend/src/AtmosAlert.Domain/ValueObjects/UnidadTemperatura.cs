namespace AtmosAlert.Domain.ValueObjects;

public enum UnidadTemperatura { C, F }

/// <summary>Las temperaturas se guardan y calculan en °C; esto solo sirve para mostrarlas.</summary>
public static class ConversionTemperatura
{
    public static double Desde(double celsius, UnidadTemperatura unidad) =>
        unidad == UnidadTemperatura.F ? celsius * 9 / 5 + 32 : celsius;
}

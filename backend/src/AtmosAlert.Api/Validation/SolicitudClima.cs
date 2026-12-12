using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Api.Validation;

public static class SolicitudClima
{
    public static readonly string MensajeActividad =
        $"actividad debe ser una de: {string.Join(", ", Enum.GetNames<Actividad>()).ToLowerInvariant()}.";

    public const string MensajeUnidad = "unidad debe ser c o f.";

    /// <summary>"c" o "f"; si no se envía, °C.</summary>
    public static bool TryUnidad(string? texto, out UnidadTemperatura unidad)
    {
        unidad = UnidadTemperatura.C;
        if (texto is null) return true;
        if (texto.Equals("f", StringComparison.OrdinalIgnoreCase)) unidad = UnidadTemperatura.F;
        else if (!texto.Equals("c", StringComparison.OrdinalIgnoreCase)) return false;
        return true;
    }

    public static bool TryCrear(
        double? lat, double? lon, string? actividad, bool exigeActividad,
        out GeoPoint punto, out Actividad act, out Dictionary<string, string[]> errores)
    {
        errores = [];
        punto = default;
        act = default;

        if (lat is null or double.NaN || lat < -90 || lat > 90)
            errores["lat"] = ["lat es obligatoria y debe estar entre -90 y 90."];
        if (lon is null or double.NaN || lon < -180 || lon > 180)
            errores["lon"] = ["lon es obligatoria y debe estar entre -180 y 180."];
        if (exigeActividad && !LimitesPorActividad.TryParse(actividad, out act))
            errores["actividad"] = [MensajeActividad];

        if (errores.Count > 0) return false;
        punto = new GeoPoint(lat!.Value, lon!.Value);
        return true;
    }
}

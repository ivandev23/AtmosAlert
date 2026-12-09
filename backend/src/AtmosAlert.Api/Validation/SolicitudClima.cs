using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Api.Validation;

public static class SolicitudClima
{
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
            errores["actividad"] = ["actividad debe ser correr, moto, picnic o viaje."];

        if (errores.Count > 0) return false;
        punto = new GeoPoint(lat!.Value, lon!.Value);
        return true;
    }
}

using AtmosAlert.Domain.Services;
using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Api.Validation;

public static class SolicitudMapa
{
    public static bool TryCrear(
        double? norte, double? sur, double? este, double? oeste, int? maxPuntos,
        out AreaMapa area, out int max, out Dictionary<string, string[]> errores)
    {
        errores = [];
        area = default;
        max = maxPuntos ?? CuadriculaViento.MaximoPuntos;

        if (norte is null or double.NaN || norte < -90 || norte > 90)
            errores["norte"] = ["norte es obligatorio y debe estar entre -90 y 90."];
        if (sur is null or double.NaN || sur < -90 || sur > 90)
            errores["sur"] = ["sur es obligatorio y debe estar entre -90 y 90."];
        // El mapa se repite hacia los lados: se aceptan longitudes de hasta una vuelta extra.
        if (este is null or double.NaN || este < -540 || este > 540)
            errores["este"] = ["este es obligatorio y debe estar entre -540 y 540."];
        if (oeste is null or double.NaN || oeste < -540 || oeste > 540)
            errores["oeste"] = ["oeste es obligatorio y debe estar entre -540 y 540."];
        if (max is < CuadriculaViento.MinimoPuntos or > CuadriculaViento.MaximoPuntos)
            errores["maxPuntos"] = [$"maxPuntos debe estar entre {CuadriculaViento.MinimoPuntos} y {CuadriculaViento.MaximoPuntos}."];

        if (errores.Count > 0) return false;

        if (norte <= sur) errores["norte"] = ["norte debe ser mayor que sur."];
        if (este <= oeste) errores["este"] = ["este debe ser mayor que oeste."];
        else if (este - oeste > 360) errores["este"] = ["El área no puede abarcar más de 360° de longitud."];
        if (errores.Count > 0) return false;

        area = new AreaMapa(norte!.Value, sur!.Value, este!.Value, oeste!.Value);
        return true;
    }
}

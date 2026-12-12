using AtmosAlert.Domain.Entities;
using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Domain.Services;

public sealed record ActividadEntrada(
    string? Actividad,
    double? LluviaMaximaPct,
    double? VientoMaximoKmh,
    double? TemperaturaMinimaC,
    double? TemperaturaMaximaC,
    double? UvMaximo);

public sealed record FavoritoValidado(
    string Nombre,
    double Latitud,
    double Longitud,
    IReadOnlyList<LimiteFavorito> Limites);

public static class ValidacionFavorito
{
    public static (FavoritoValidado? Resultado, Dictionary<string, string[]> Errores) Validar(
        string? nombre,
        double? latitud,
        double? longitud,
        IReadOnlyList<ActividadEntrada>? actividades)
    {
        var errores = new Dictionary<string, string[]>();
        var nombreLimpio = (nombre ?? "").Trim();
        if (nombreLimpio.Length == 0 || nombreLimpio.Length > LugarFavorito.NombreMaximo)
            errores["nombre"] = [$"El nombre debe tener entre 1 y {LugarFavorito.NombreMaximo} caracteres."];

        if (!FinitoEnRango(latitud, -90, 90))
            errores["latitud"] = ["La latitud debe estar entre -90 y 90."];
        if (!FinitoEnRango(longitud, -180, 180))
            errores["longitud"] = ["La longitud debe estar entre -180 y 180."];

        var limites = new List<LimiteFavorito>();
        if (actividades is null || actividades.Count == 0)
        {
            errores["actividades"] = ["Elige al menos una actividad."];
        }
        else
        {
            var vistas = new HashSet<Actividad>();
            for (var i = 0; i < actividades.Count; i++)
                ValidarActividad(i, actividades[i], vistas, limites, errores);
        }

        if (errores.Count > 0) return (null, errores);
        return (new(nombreLimpio, latitud!.Value, longitud!.Value, limites), errores);
    }

    private static void ValidarActividad(
        int i,
        ActividadEntrada a,
        HashSet<Actividad> vistas,
        List<LimiteFavorito> limites,
        Dictionary<string, string[]> errores)
    {
        var prefijo = $"actividades[{i}]";
        var valida = LimitesPorActividad.TryParse(a.Actividad, out var act);
        if (!valida)
            errores[$"{prefijo}.actividad"] = ["Actividad no reconocida."];
        else if (!vistas.Add(act))
            errores[$"{prefijo}.actividad"] = ["No repitas la misma actividad en un lugar."];

        var lluviaOk = ExigirRango(a.LluviaMaximaPct, 0, 100, $"{prefijo}.lluviaMaximaPct", "La lluvia máxima debe estar entre 0 y 100 %.", errores);
        var vientoOk = ExigirRango(a.VientoMaximoKmh, 0, 150, $"{prefijo}.vientoMaximoKmh", "El viento máximo debe estar entre 0 y 150 km/h.", errores);
        var minOk = ExigirRango(a.TemperaturaMinimaC, -40, 55, $"{prefijo}.temperaturaMinimaC", "La temperatura mínima debe estar entre -40 y 55 °C.", errores);
        var maxOk = ExigirRango(a.TemperaturaMaximaC, -40, 55, $"{prefijo}.temperaturaMaximaC", "La temperatura máxima debe estar entre -40 y 55 °C.", errores);
        var uvOk = ExigirRango(a.UvMaximo, 0, 15, $"{prefijo}.uvMaximo", "El índice UV máximo debe estar entre 0 y 15.", errores);

        if (minOk && maxOk && a.TemperaturaMinimaC >= a.TemperaturaMaximaC)
            errores[$"{prefijo}.temperaturaMinimaC"] = ["La temperatura mínima debe ser menor que la máxima."];
        else if (valida && lluviaOk && vientoOk && minOk && maxOk && uvOk)
            limites.Add(LimiteFavorito.De(act, new(
                a.LluviaMaximaPct!.Value, a.VientoMaximoKmh!.Value,
                a.TemperaturaMinimaC!.Value, a.TemperaturaMaximaC!.Value, a.UvMaximo!.Value)));
    }

    private static bool ExigirRango(
        double? valor, double min, double max, string clave, string mensaje, Dictionary<string, string[]> errores)
    {
        if (FinitoEnRango(valor, min, max)) return true;
        errores[clave] = [mensaje];
        return false;
    }

    private static bool FinitoEnRango(double? v, double min, double max) =>
        v is { } x && !double.IsNaN(x) && !double.IsInfinity(x) && x >= min && x <= max;
}

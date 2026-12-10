using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Domain.Services;

/// <summary>
/// Reglas de dominio para consistencia de condiciones actuales y derivación desde reportes METAR.
/// </summary>
public static class CondicionClima
{
    /// <summary>Mismo umbral mínimo de precipitación visible que usa la tarjeta de lluvia (mm/h).</summary>
    public const double UmbralMinimoLluviaMm = 0.1;

    private const double RadioTierraKm = 6371.0;

    /// <summary>
    /// Evita mostrar códigos de llovizna o lluvia cuando el modelo numérico apenas interpola
    /// trazas (&lt; 0.1 mm) y reemplaza por el código de nubosidad equivalente.
    /// </summary>
    public static int CorregirRuidoLluvia(int codigoWmo, double precipitacionMm, double? nubosidadPct)
    {
        if (precipitacionMm >= UmbralMinimoLluviaMm || !EsCodigoLluviaLiquida(codigoWmo))
            return codigoWmo;

        return nubosidadPct switch
        {
            null => 2,
            < 20 => 0,
            < 45 => 1,
            < 75 => 2,
            _ => 3,
        };
    }

    public static bool EsCodigoLluviaLiquida(int codigoWmo) =>
        codigoWmo is (>= 51 and <= 57) or (>= 61 and <= 67) or (>= 80 and <= 82);

    /// <summary>Distancia geodésica aproximada en kilómetros (Haversine).</summary>
    public static double DistanciaKm(GeoPoint a, GeoPoint b)
    {
        var dLat = Rad(b.Latitud - a.Latitud);
        var dLon = Rad(b.Longitud - a.Longitud);
        var lat1 = Rad(a.Latitud);
        var lat2 = Rad(b.Latitud);
        var h = Math.Pow(Math.Sin(dLat / 2), 2)
            + Math.Cos(lat1) * Math.Cos(lat2) * Math.Pow(Math.Sin(dLon / 2), 2);
        return 2 * RadioTierraKm * Math.Asin(Math.Min(1.0, Math.Sqrt(h)));
    }

    private static double Rad(double grados) => grados * Math.PI / 180.0;

    /// <summary>Humedad relativa (%) calculada con fórmula de Magnus desde temperatura y punto de rocío (°C).</summary>
    public static double HumedadRelativa(double tempC, double puntoRocioC)
    {
        var es = Math.Exp(17.625 * tempC / (243.04 + tempC));
        var e = Math.Exp(17.625 * puntoRocioC / (243.04 + puntoRocioC));
        return Math.Clamp(Math.Round(100.0 * e / es, 0), 0, 100);
    }

    /// <summary>Sensación térmica (fórmula de Steadman) a partir de °C, % humedad y viento en km/h.</summary>
    public static double SensacionTermica(double tempC, double humedadPct, double vientoKmh)
    {
        var presionVapor = (humedadPct / 100.0) * 6.105 * Math.Exp(17.27 * tempC / (237.7 + tempC));
        var vientoMs = Math.Max(0, vientoKmh) / 3.6;
        return Math.Round(tempC + 0.33 * presionVapor - 0.70 * vientoMs - 4.0, 1);
    }

    /// <summary>
    /// Mapea fenómenos presentes (<c>wxString</c>) y capas de nubes de un METAR a códigos WMO.
    /// Devuelve null si el reporte no incluye nubes ni fenómeno (p. ej. boyas automáticas sin sensor de cielo).
    /// </summary>
    public static int? CodigoDesdeMetar(string? wxString, IReadOnlyList<string>? capasNubes, string? rawOb = null)
    {
        var wx = (wxString ?? "").Trim().ToUpperInvariant();
        if (wx.Length > 0)
        {
            if (wx.Contains("TS", StringComparison.Ordinal))
                return wx.Contains("GR", StringComparison.Ordinal) || wx.Contains("GS", StringComparison.Ordinal) ? 96 : 95;
            if (wx.Contains("GR", StringComparison.Ordinal) || wx.Contains("GS", StringComparison.Ordinal))
                return 96;
            if (wx.Contains("FZRA", StringComparison.Ordinal))
                return wx.StartsWith('+') ? 67 : 66;
            if (wx.Contains("FZDZ", StringComparison.Ordinal))
                return 56;
            if (wx.Contains("SHSN", StringComparison.Ordinal))
                return wx.StartsWith('+') ? 86 : 85;
            if (wx.Contains("SN", StringComparison.Ordinal) || wx.Contains("SG", StringComparison.Ordinal))
                return wx.StartsWith('+') ? 75 : wx.StartsWith('-') ? 71 : 73;
            if (wx.Contains("SHRA", StringComparison.Ordinal) && !wx.Contains("VC", StringComparison.Ordinal))
                return wx.StartsWith('+') ? 82 : wx.StartsWith('-') ? 80 : 81;
            if (wx.Contains("RA", StringComparison.Ordinal) && !wx.Contains("VC", StringComparison.Ordinal))
                return wx.StartsWith('+') ? 65 : wx.StartsWith('-') ? 61 : 63;
            if (wx.Contains("DZ", StringComparison.Ordinal) && !wx.Contains("VC", StringComparison.Ordinal))
                return wx.StartsWith('+') ? 55 : wx.StartsWith('-') ? 51 : 53;
            if (wx.Contains("FG", StringComparison.Ordinal))
                return 45;
        }

        if (capasNubes is not null)
        {
            if (capasNubes.Count == 0) return 0;
            if (capasNubes.Any(c => string.Equals(c, "OVC", StringComparison.OrdinalIgnoreCase))) return 3;
            if (capasNubes.Any(c => string.Equals(c, "BKN", StringComparison.OrdinalIgnoreCase)
                                    || string.Equals(c, "SCT", StringComparison.OrdinalIgnoreCase))) return 2;
            if (capasNubes.Any(c => string.Equals(c, "FEW", StringComparison.OrdinalIgnoreCase))) return 1;
            if (capasNubes.Any(c => string.Equals(c, "CLR", StringComparison.OrdinalIgnoreCase)
                                    || string.Equals(c, "SKC", StringComparison.OrdinalIgnoreCase)
                                    || string.Equals(c, "CAVOK", StringComparison.OrdinalIgnoreCase)
                                    || string.Equals(c, "NCD", StringComparison.OrdinalIgnoreCase))) return 0;
        }

        var raw = (rawOb ?? "").ToUpperInvariant();
        if (raw.Contains(" CAVOK", StringComparison.Ordinal)
            || raw.Contains(" SKC", StringComparison.Ordinal)
            || raw.Contains(" CLR", StringComparison.Ordinal)
            || raw.Contains(" NCD", StringComparison.Ordinal))
            return 0;

        return null;
    }
}

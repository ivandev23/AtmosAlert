using System.Globalization;
using System.Text.Json;
using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Services;
using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Infrastructure.Weather;

public sealed class OpenMeteoProvider(HttpClient http) : IWeatherProvider
{
    private const string Current =
        "temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,precipitation,precipitation_probability,cloud_cover";
    private const string Hourly = "precipitation_probability,precipitation";
    private const string Daily =
        "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,uv_index_max";

    public async Task<Pronostico> GetForecastAsync(GeoPoint point, int dias, CancellationToken ct)
    {
        var lat = point.Latitud.ToString(CultureInfo.InvariantCulture);
        var lon = point.Longitud.ToString(CultureInfo.InvariantCulture);
        var url = $"v1/forecast?latitude={lat}&longitude={lon}&current={Current}&hourly={Hourly}&daily={Daily}&timezone=auto&forecast_days={dias}";

        using var resp = await http.GetAsync(url, ct);
        resp.EnsureSuccessStatusCode();
        await using var stream = await resp.Content.ReadAsStreamAsync(ct);
        using var doc = await JsonDocument.ParseAsync(stream, cancellationToken: ct);
        return Mapear(doc.RootElement);
    }

    public static Pronostico Mapear(JsonElement root)
    {
        var c = root.GetProperty("current");
        var precipitacion = NumProp(c, "precipitation");
        var nubosidad = NumPropNullable(c, "cloud_cover");
        var codigo = CondicionClima.CorregirRuidoLluvia(
            c.GetProperty("weather_code").GetInt32(),
            precipitacion,
            nubosidad);
        var actual = new ClimaActual(
            c.GetProperty("time").GetString()!,
            c.GetProperty("temperature_2m").GetDouble(),
            c.GetProperty("apparent_temperature").GetDouble(),
            c.GetProperty("relative_humidity_2m").GetDouble(),
            c.GetProperty("wind_speed_10m").GetDouble(),
            codigo,
            precipitacion,
            NumProp(c, "precipitation_probability"));

        var d = root.GetProperty("daily");
        var fechas = d.GetProperty("time");
        var lista = new List<PronosticoDiario>(fechas.GetArrayLength());
        for (var i = 0; i < fechas.GetArrayLength(); i++)
        {
            lista.Add(new PronosticoDiario(
                DateOnly.Parse(fechas[i].GetString()!, CultureInfo.InvariantCulture),
                (int)Num(d, "weather_code", i),
                Num(d, "temperature_2m_min", i),
                Num(d, "temperature_2m_max", i),
                Num(d, "precipitation_probability_max", i),
                Num(d, "wind_speed_10m_max", i),
                Num(d, "uv_index_max", i),
                Num(d, "precipitation_sum", i)));
        }

        var horas = new List<PronosticoHorario>();
        if (root.TryGetProperty("hourly", out var h)
            && h.TryGetProperty("time", out var tiempos)
            && tiempos.ValueKind == JsonValueKind.Array)
        {
            for (var i = 0; i < tiempos.GetArrayLength(); i++)
            {
                var hora = tiempos[i].GetString();
                if (string.IsNullOrWhiteSpace(hora)) continue;
                horas.Add(new PronosticoHorario(
                    hora,
                    Num(h, "precipitation_probability", i),
                    Num(h, "precipitation", i)));
            }
        }

        return new Pronostico(root.GetProperty("timezone").GetString() ?? "UTC", actual, lista, horas);
    }

    // Open-Meteo puede devolver null en algunos intervalos; se toma 0 para no romper la consulta.
    private static double Num(JsonElement grupo, string campo, int i)
    {
        if (!grupo.TryGetProperty(campo, out var arr) || arr.ValueKind != JsonValueKind.Array || i >= arr.GetArrayLength())
            return 0;
        var v = arr[i];
        return v.ValueKind == JsonValueKind.Number ? v.GetDouble() : 0;
    }

    private static double NumProp(JsonElement obj, string campo) =>
        obj.TryGetProperty(campo, out var v) && v.ValueKind == JsonValueKind.Number ? v.GetDouble() : 0;

    private static double? NumPropNullable(JsonElement obj, string campo) =>
        obj.TryGetProperty(campo, out var v) && v.ValueKind == JsonValueKind.Number ? v.GetDouble() : null;
}

using System.Globalization;
using System.Text.Json;
using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Infrastructure.Weather;

public sealed class OpenMeteoProvider(HttpClient http) : IWeatherProvider
{
    private const string Current = "temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m";
    private const string Daily = "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max,uv_index_max";

    public async Task<Pronostico> GetForecastAsync(GeoPoint point, int dias, CancellationToken ct)
    {
        var lat = point.Latitud.ToString(CultureInfo.InvariantCulture);
        var lon = point.Longitud.ToString(CultureInfo.InvariantCulture);
        var url = $"v1/forecast?latitude={lat}&longitude={lon}&current={Current}&daily={Daily}&timezone=auto&forecast_days={dias}";

        using var resp = await http.GetAsync(url, ct);
        resp.EnsureSuccessStatusCode();
        await using var stream = await resp.Content.ReadAsStreamAsync(ct);
        using var doc = await JsonDocument.ParseAsync(stream, cancellationToken: ct);
        var root = doc.RootElement;

        var c = root.GetProperty("current");
        var actual = new ClimaActual(
            c.GetProperty("time").GetString()!,
            c.GetProperty("temperature_2m").GetDouble(),
            c.GetProperty("apparent_temperature").GetDouble(),
            c.GetProperty("relative_humidity_2m").GetDouble(),
            c.GetProperty("wind_speed_10m").GetDouble(),
            c.GetProperty("weather_code").GetInt32());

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
                Num(d, "uv_index_max", i)));
        }

        return new Pronostico(root.GetProperty("timezone").GetString() ?? "UTC", actual, lista);
    }

    // Open-Meteo puede devolver null en algunos días; se toma 0 para no romper la consulta.
    private static double Num(JsonElement daily, string campo, int i)
    {
        var v = daily.GetProperty(campo)[i];
        return v.ValueKind == JsonValueKind.Number ? v.GetDouble() : 0;
    }
}

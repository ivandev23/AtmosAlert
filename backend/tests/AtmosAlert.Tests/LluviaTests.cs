using System.Net;
using System.Text;
using System.Text.Json;
using AtmosAlert.Api.Controllers;
using AtmosAlert.Application.Ports;
using AtmosAlert.Application.UseCases;
using AtmosAlert.Domain.ValueObjects;
using AtmosAlert.Infrastructure.Weather;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Memory;

namespace AtmosAlert.Tests;

public class LluviaTests
{
    private sealed class StubHttpHandler(Func<HttpRequestMessage, HttpResponseMessage> responder) : HttpMessageHandler
    {
        public Uri? UltimaUri { get; private set; }

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            UltimaUri = request.RequestUri;
            return Task.FromResult(responder(request));
        }
    }

    private sealed class CountingWeatherProvider(Pronostico respuesta) : IWeatherProvider
    {
        public int Llamadas { get; private set; }

        public Task<Pronostico> GetForecastAsync(GeoPoint point, int dias, CancellationToken ct)
        {
            Llamadas++;
            return Task.FromResult(respuesta);
        }
    }

    [Fact]
    public void Mapear_extrae_lluvia_actual_por_hora_y_diaria_tolerando_nulos()
    {
        const string json = """
        {
          "timezone": "America/Bogota",
          "current": {
            "time": "2026-12-09T20:15",
            "temperature_2m": 28.1,
            "apparent_temperature": 31.4,
            "relative_humidity_2m": 78,
            "wind_speed_10m": 16.5,
            "weather_code": 61,
            "precipitation": 1.2,
            "precipitation_probability": 65
          },
          "hourly": {
            "time": ["2026-12-09T20:00", "2026-12-09T21:00", "2026-12-09T22:00"],
            "precipitation_probability": [65, null, 80],
            "precipitation": [1.4, null, 4.8]
          },
          "daily": {
            "time": ["2026-12-09", "2026-12-10"],
            "weather_code": [61, 80],
            "temperature_2m_min": [24.0, 24.5],
            "temperature_2m_max": [32.0, 31.5],
            "precipitation_sum": [6.2, null],
            "precipitation_probability_max": [80, 45],
            "wind_speed_10m_max": [22.0, 18.0],
            "uv_index_max": [9.0, 8.5]
          }
        }
        """;

        using var doc = JsonDocument.Parse(json);
        var p = OpenMeteoProvider.Mapear(doc.RootElement);

        Assert.Equal("America/Bogota", p.ZonaHoraria);
        Assert.Equal(1.2, p.Actual.PrecipitacionMm);
        Assert.Equal(65, p.Actual.ProbabilidadLluviaPct);

        Assert.NotNull(p.Horas);
        Assert.Equal(3, p.Horas!.Count);
        Assert.Equal("2026-12-09T20:00", p.Horas[0].HoraLocal);
        Assert.Equal(65, p.Horas[0].ProbabilidadLluviaPct);
        Assert.Equal(1.4, p.Horas[0].PrecipitacionMm);
        Assert.Equal(0, p.Horas[1].ProbabilidadLluviaPct);
        Assert.Equal(0, p.Horas[1].PrecipitacionMm);
        Assert.Equal(4.8, p.Horas[2].PrecipitacionMm);

        Assert.Equal(2, p.Dias.Count);
        Assert.Equal(6.2, p.Dias[0].PrecipitacionMm);
        Assert.Equal(80, p.Dias[0].ProbabilidadLluviaPct);
        Assert.Equal(0, p.Dias[1].PrecipitacionMm);
    }

    [Fact]
    public async Task Proveedor_consulta_open_meteo_con_lluvia_horaria_diaria_y_timezone_auto()
    {
        const string json = """
        {
          "timezone": "America/Bogota",
          "current": {
            "time": "2026-12-09T20:00",
            "temperature_2m": 28,
            "apparent_temperature": 31,
            "relative_humidity_2m": 75,
            "wind_speed_10m": 15,
            "weather_code": 2,
            "precipitation": 0,
            "precipitation_probability": 10
          },
          "hourly": {
            "time": ["2026-12-09T20:00"],
            "precipitation_probability": [10],
            "precipitation": [0]
          },
          "daily": {
            "time": ["2026-12-09"],
            "weather_code": [2],
            "temperature_2m_min": [24],
            "temperature_2m_max": [32],
            "precipitation_sum": [0.5],
            "precipitation_probability_max": [30],
            "wind_speed_10m_max": [20],
            "uv_index_max": [8]
          }
        }
        """;

        var handler = new StubHttpHandler(_ => new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent(json, Encoding.UTF8, "application/json"),
        });
        var provider = new OpenMeteoProvider(new HttpClient(handler) { BaseAddress = new Uri("https://api.open-meteo.com/") });

        var p = await provider.GetForecastAsync(new GeoPoint(10.96, -74.80), 7, default);

        Assert.NotNull(handler.UltimaUri);
        var query = handler.UltimaUri!.Query;
        Assert.Contains("timezone=auto", query);
        Assert.Contains("forecast_days=7", query);
        Assert.Contains("precipitation_probability", query);
        Assert.Contains("precipitation_sum", query);
        Assert.Equal("America/Bogota", p.ZonaHoraria);
    }

    [Fact]
    public async Task Caso_de_uso_devuelve_proximas_48_horas_desde_hora_local_y_7_dias()
    {
        var inicio = new DateTime(2026, 12, 9, 0, 0, 0);
        var horas = Enumerable.Range(0, 7 * 24).Select(i =>
        {
            var dt = inicio.AddHours(i);
            return new PronosticoHorario(dt.ToString("yyyy-MM-ddTHH:mm"), i % 100, i == 25 ? 3.5 : 0);
        }).ToList();
        var dias = Enumerable.Range(0, 7).Select(i =>
            new PronosticoDiario(DateOnly.FromDateTime(inicio).AddDays(i), 2, 24, 32, 30, 18, 8, i * 1.5)).ToList();

        var pronostico = new Pronostico(
            "America/Bogota",
            new ClimaActual("2026-12-09T20:15", 28, 31, 78, 15, 2, 0, 20),
            dias,
            horas);

        var r = await new ConsultarLluvia(new CountingWeatherProvider(pronostico))
            .EjecutarAsync(new GeoPoint(10.96, -74.80), default);

        Assert.Equal(48, r.Horas.Count);
        Assert.Equal("2026-12-09T20:00", r.Horas[0].HoraLocal);
        Assert.Equal("2026-12-11T19:00", r.Horas[^1].HoraLocal);
        Assert.Equal(7, r.Dias.Count);
        Assert.Equal("America/Bogota", r.ZonaHoraria);
    }

    [Fact]
    public async Task Cache_de_pronostico_dura_10_minutos_y_se_reutiliza_en_lluvia()
    {
        using var memory = new MemoryCache(new MemoryCacheOptions());
        var inner = new CountingWeatherProvider(new Pronostico(
            "America/Bogota",
            new ClimaActual("2026-12-09T20:00", 28, 30, 70, 10, 0),
            [new PronosticoDiario(new DateOnly(2026, 12, 9), 0, 24, 32, 10, 15, 7, 0.2)],
            [new PronosticoHorario("2026-12-09T20:00", 10, 0.2)]));
        var cached = new CachedWeatherProvider(inner, memory);

        Assert.Equal(TimeSpan.FromMinutes(10), CachedWeatherProvider.Ttl);

        var caso = new ConsultarLluvia(cached);
        await caso.EjecutarAsync(new GeoPoint(10.961, -74.801), default);
        await caso.EjecutarAsync(new GeoPoint(10.962, -74.802), default);

        Assert.Equal(1, inner.Llamadas);
    }

    [Fact]
    public async Task Controlador_devuelve_400_problem_details_con_coordenadas_invalidas()
    {
        var ctrl = new LluviaController(new ConsultarLluvia(new CountingWeatherProvider(
            new Pronostico("UTC", new ClimaActual("2026-12-09T20:00", 20, 20, 50, 10, 0), []))));

        var resp = await ctrl.Get(95, -200, default);

        var bad = Assert.IsType<BadRequestObjectResult>(resp);
        var details = Assert.IsType<ValidationProblemDetails>(bad.Value);
        Assert.True(details.Errors.ContainsKey("lat"));
        Assert.True(details.Errors.ContainsKey("lon"));
    }
}

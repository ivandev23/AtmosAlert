using System.Net;
using System.Text;
using System.Text.Json;
using AtmosAlert.Api.Controllers;
using AtmosAlert.Application.Ports;
using AtmosAlert.Application.UseCases;
using AtmosAlert.Domain.Services;
using AtmosAlert.Domain.ValueObjects;
using AtmosAlert.Infrastructure.Weather;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Memory;

namespace AtmosAlert.Tests;

public class ObservacionClimaTests
{
    private static readonly DateTimeOffset Ahora = new(2026, 12, 10, 20, 45, 0, TimeSpan.Zero);

    private sealed class TiempoFijo(DateTimeOffset ahora) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => ahora;
    }

    private sealed class StubHttpHandler(Func<HttpRequestMessage, HttpResponseMessage> responder) : HttpMessageHandler
    {
        public int Llamadas { get; private set; }
        public Uri? UltimaUri { get; private set; }

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            Llamadas++;
            UltimaUri = request.RequestUri;
            return Task.FromResult(responder(request));
        }
    }

    private sealed class FakeWeather(Pronostico pronostico) : IWeatherProvider
    {
        public Task<Pronostico> GetForecastAsync(GeoPoint point, int dias, CancellationToken ct) =>
            Task.FromResult(pronostico);
    }

    private sealed class FakeObs(Func<ResultadoObservacion> responder) : IObservationProvider
    {
        public int Llamadas { get; private set; }

        public Task<ResultadoObservacion> GetNearestAsync(GeoPoint point, CancellationToken ct)
        {
            Llamadas++;
            return Task.FromResult(responder());
        }
    }

    [Theory]
    [InlineData(51, 0.08, 85.0, 3)]  // ruido numérico con cielo muy nublado -> Nublado
    [InlineData(51, 0.05, 50.0, 2)]  // ruido numérico con nubosidad media -> Parcialmente nublado
    [InlineData(61, 0.00, 10.0, 0)]  // código lluvia sin mm y despejado -> Despejado
    [InlineData(51, 0.25, 85.0, 51)] // lluvia real (>= 0.1 mm) se mantiene
    [InlineData(95, 0.00, 90.0, 95)] // tormenta se mantiene
    public void Corregir_ruido_lluvia_evita_falsas_lloviznas_bajo_umbral(
        int codigo, double mm, double nubosidad, int esperado)
    {
        Assert.Equal(esperado, CondicionClima.CorregirRuidoLluvia(codigo, mm, nubosidad));
    }

    [Fact]
    public async Task OpenMeteo_pide_cloud_cover_y_limpia_llovizna_menor_a_0_1_mm()
    {
        const string json = """
        {
          "timezone": "America/Bogota",
          "current": {
            "time": "2026-12-10T15:45",
            "temperature_2m": 32.9,
            "apparent_temperature": 36.9,
            "relative_humidity_2m": 57,
            "wind_speed_10m": 10.3,
            "weather_code": 51,
            "precipitation": 0.08,
            "precipitation_probability": 8,
            "cloud_cover": 85
          },
          "hourly": { "time": [], "precipitation_probability": [], "precipitation": [] },
          "daily": {
            "time": ["2026-12-10"],
            "weather_code": [3],
            "temperature_2m_min": [24.0],
            "temperature_2m_max": [34.0],
            "precipitation_sum": [0.0],
            "precipitation_probability_max": [20],
            "wind_speed_10m_max": [14.0],
            "uv_index_max": [8.0]
          }
        }
        """;

        var handler = new StubHttpHandler(_ => new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent(json, Encoding.UTF8, "application/json"),
        });
        var prov = new OpenMeteoProvider(new HttpClient(handler) { BaseAddress = new Uri("https://api.open-meteo.com/") });

        var p = await prov.GetForecastAsync(new GeoPoint(9.658, -73.748), 7, default);

        Assert.Contains("cloud_cover", handler.UltimaUri!.Query);
        Assert.Equal(3, p.Actual.CodigoClima);
    }

    [Fact]
    public async Task Metar_lee_estacion_cercana_y_convierte_viento_y_humedad()
    {
        const string metar = """
        [
          {
            "icaoId": "SKBQ",
            "name": "Barranquilla/Cortissoz Arpt, AT, CO",
            "lat": 10.883,
            "lon": -74.78,
            "reportTime": "2026-12-10T20:00:00.000Z",
            "temp": 32,
            "dewp": 24,
            "wspd": 10,
            "wxString": null,
            "clouds": [],
            "rawOb": "METAR SKBQ 102000Z 03010KT CAVOK 32/24 Q1006"
          },
          {
            "icaoId": "LEJANA",
            "name": "Muy lejana",
            "lat": 12.0,
            "lon": -74.78,
            "reportTime": "2026-12-10T20:00:00.000Z",
            "temp": 29,
            "dewp": 22,
            "wspd": 5,
            "clouds": []
          }
        ]
        """;

        var handler = new StubHttpHandler(_ => new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent(metar, Encoding.UTF8, "application/json"),
        });
        var prov = new AviationWeatherMetarProvider(
            new HttpClient(handler) { BaseAddress = new Uri("https://aviationweather.gov/") },
            new TiempoFijo(Ahora));

        var r = await prov.GetNearestAsync(new GeoPoint(10.96, -74.80), default);

        Assert.Equal(EstadoObservacion.Real, r.Estado);
        Assert.NotNull(r.Observacion);
        Assert.Equal("SKBQ", r.Observacion!.EstacionId);
        Assert.InRange(r.Observacion.DistanciaKm, 5, 15);
        Assert.Equal(32, r.Observacion.TemperaturaC);
        Assert.Equal(18.5, r.Observacion.VientoKmh); // 10 kt * 1.852
        Assert.InRange(r.Observacion.HumedadPct, 60, 66);
        Assert.Equal(0, r.Observacion.CodigoClima); // CAVOK / sin nubes -> Despejado
    }

    [Fact]
    public async Task Metar_devuelve_sin_cobertura_ante_204_o_estacion_vencida()
    {
        var handler204 = new StubHttpHandler(_ => new HttpResponseMessage(HttpStatusCode.NoContent));
        var prov204 = new AviationWeatherMetarProvider(
            new HttpClient(handler204) { BaseAddress = new Uri("https://aviationweather.gov/") },
            new TiempoFijo(Ahora));

        var r204 = await prov204.GetNearestAsync(new GeoPoint(9.658, -73.748), default);
        Assert.Equal(EstadoObservacion.SinCobertura, r204.Estado);

        using var docViejo = JsonDocument.Parse("""
        [{
          "icaoId": "OLD1",
          "lat": 10.96,
          "lon": -74.80,
          "reportTime": "2026-12-10T17:00:00.000Z",
          "temp": 30,
          "dewp": 22,
          "wspd": 8,
          "clouds": []
        }]
        """);
        var rVieja = AviationWeatherMetarProvider.Mapear(docViejo.RootElement, new GeoPoint(10.96, -74.80), Ahora);
        Assert.Equal(EstadoObservacion.SinCobertura, rVieja.Estado);
    }

    [Fact]
    public void Metar_mapea_fenomenos_y_capas_de_nubes()
    {
        Assert.Equal(61, CondicionClima.CodigoDesdeMetar("-RA", ["OVC"]));
        Assert.Equal(95, CondicionClima.CodigoDesdeMetar("TSRA", ["BKN"]));
        Assert.Equal(45, CondicionClima.CodigoDesdeMetar("FG", null));
        Assert.Equal(3, CondicionClima.CodigoDesdeMetar(null, ["FEW", "OVC"]));
        Assert.Equal(2, CondicionClima.CodigoDesdeMetar(null, ["SCT"]));
        Assert.Null(CondicionClima.CodigoDesdeMetar(null, null, "AUTO CWWB 102000Z 24002KT 10/01"));
    }

    [Fact]
    public async Task ConsultarPronostico_aplica_observacion_real_y_expone_fuente_o_error()
    {
        var basePronostico = new Pronostico(
            "America/Bogota",
            new ClimaActual("2026-12-10T15:30", 30.0, 33.0, 70, 12, 3),
            []);

        var obsReal = new ObservacionActual(
            "SKBQ",
            "Barranquilla/Cortissoz Arpt",
            8.9,
            new DateTimeOffset(2026, 12, 10, 20, 0, 0, TimeSpan.Zero),
            32.0,
            37.1,
            63,
            18.5,
            0);

        var casoReal = new ConsultarPronostico(new FakeWeather(basePronostico), new FakeObs(() => ResultadoObservacion.Ok(obsReal)));
        var resReal = await casoReal.EjecutarAsync(new GeoPoint(10.96, -74.80), default);

        Assert.Equal(EstadoObservacion.Real, resReal.FuenteActual!.Estado);
        Assert.Equal("SKBQ", resReal.FuenteActual.EstacionId);
        Assert.Equal(32.0, resReal.Actual.TemperaturaC);
        Assert.Equal("2026-12-10T15:00", resReal.Actual.ActualizadoLocal); // 20:00Z en America/Bogota
        Assert.Equal(0, resReal.Actual.CodigoClima);

        var casoError = new ConsultarPronostico(
            new FakeWeather(basePronostico),
            new FakeObs(() => throw new HttpRequestException("timeout")));
        var resError = await casoError.EjecutarAsync(new GeoPoint(9.658, -73.748), default);

        Assert.Equal(EstadoObservacion.NoDisponible, resError.FuenteActual!.Estado);
        Assert.Equal(30.0, resError.Actual.TemperaturaC);

        var ctrl = new PronosticoController(casoReal);
        var ok = Assert.IsType<OkObjectResult>(await ctrl.Get(10.96, -74.80, default));
        Assert.NotNull(ok.Value);
    }

    [Fact]
    public async Task Cache_observacion_dura_5_min_y_no_guarda_fallos()
    {
        using var memory = new MemoryCache(new MemoryCacheOptions());
        var fallar = true;
        var inner = new FakeObs(() =>
            fallar ? throw new HttpRequestException("caido") : ResultadoObservacion.SinCobertura());
        var cached = new CachedObservationProvider(inner, memory);
        var p = new GeoPoint(9.658, -73.748);

        Assert.Equal(TimeSpan.FromMinutes(5), CachedObservationProvider.Ttl);
        await Assert.ThrowsAsync<HttpRequestException>(() => cached.GetNearestAsync(p, default));

        fallar = false;
        var r1 = await cached.GetNearestAsync(p, default);
        var r2 = await cached.GetNearestAsync(p, default);

        Assert.Equal(EstadoObservacion.SinCobertura, r1.Estado);
        Assert.Equal(EstadoObservacion.SinCobertura, r2.Estado);
        Assert.Equal(2, inner.Llamadas);
    }
}

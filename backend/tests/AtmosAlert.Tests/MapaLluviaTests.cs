using System.Net;
using System.Text;
using System.Text.Json;
using AtmosAlert.Api.Controllers;
using AtmosAlert.Api.Validation;
using AtmosAlert.Application.Ports;
using AtmosAlert.Application.UseCases;
using AtmosAlert.Domain.Services;
using AtmosAlert.Domain.ValueObjects;
using AtmosAlert.Infrastructure.Weather;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Hosting;

namespace AtmosAlert.Tests;

public class MapaLluviaTests
{
    private sealed class CountingRainProvider(Func<IReadOnlyList<GeoPoint>, IReadOnlyList<LluviaPunto>>? responder = null)
        : IRainMapProvider
    {
        public int Llamadas { get; private set; }
        public List<GeoPoint> Pedidos { get; } = [];

        public Task<IReadOnlyList<LluviaPunto>> GetCurrentRainAsync(IReadOnlyList<GeoPoint> puntos, CancellationToken ct)
        {
            Llamadas++;
            Pedidos.AddRange(puntos);
            var resultado = responder is not null
                ? responder(puntos)
                : puntos.Select(p => new LluviaPunto(p, 0.8, 55, DateTimeOffset.UnixEpoch)).ToList();
            return Task.FromResult(resultado);
        }
    }

    private sealed class StubHttpHandler(Func<HttpRequestMessage, HttpResponseMessage> responder) : HttpMessageHandler
    {
        public Uri? UltimaUri { get; private set; }

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            UltimaUri = request.RequestUri;
            return Task.FromResult(responder(request));
        }
    }

    private sealed class FakeEnv : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = Environments.Development;
        public string ApplicationName { get; set; } = "AtmosAlert";
        public string ContentRootPath { get; set; } = "";
        public Microsoft.Extensions.FileProviders.IFileProvider ContentRootFileProvider { get; set; } = null!;
    }

    [Theory]
    [InlineData(12.7, -4.3, -66.8, -79.2)]    // Colombia
    [InlineData(32.7, -55.0, -34.0, -118.0)]  // Latinoamérica
    [InlineData(72.0, 41.7, -52.6, -141.0)]   // Canadá
    [InlineData(49.4, 24.4, -66.9, -125.0)]   // EE. UU.
    [InlineData(11.1, 10.8, -74.6, -75.0)]    // Barranquilla y alrededores
    public void Cuadricula_para_regiones_no_supera_100_puntos_y_respeta_limites(
        double norte, double sur, double este, double oeste)
    {
        var c = CuadriculaViento.Calcular(new AreaMapa(norte, sur, este, oeste));

        Assert.InRange(c.Puntos.Count, 1, CuadriculaViento.MaximoPuntos);
        Assert.All(c.Puntos, p =>
        {
            Assert.InRange(p.Latitud, sur, norte);
            Assert.InRange(p.Longitud, oeste, este);
        });
        Assert.Equal(c.Puntos.Count, c.Puntos.Distinct().Count());
    }

    [Theory]
    [InlineData(null, 0.0, 10.0, -10.0, null, "norte")]
    [InlineData(95.0, 0.0, 10.0, -10.0, null, "norte")]
    [InlineData(10.0, -95.0, 10.0, -10.0, null, "sur")]
    [InlineData(10.0, 0.0, 600.0, -10.0, null, "este")]
    [InlineData(10.0, 0.0, 10.0, -600.0, null, "oeste")]
    [InlineData(10.0, 10.0, 10.0, -10.0, null, "norte")]     // norte <= sur
    [InlineData(5.0, 15.0, 10.0, -10.0, null, "norte")]      // invertido
    [InlineData(15.0, 5.0, -10.0, 10.0, null, "este")]       // este <= oeste
    [InlineData(15.0, 5.0, 200.0, -200.0, null, "este")]     // rectángulo > 360°
    [InlineData(15.0, 5.0, 10.0, -10.0, 101, "maxPuntos")]   // supera 100
    [InlineData(15.0, 5.0, 10.0, -10.0, 10, "maxPuntos")]    // bajo mínimo
    public void Validacion_rectangulo_y_limites_rechaza_entradas_invalidas(
        double? n, double? s, double? e, double? o, int? maxPuntos, string campoEsperado)
    {
        var ok = SolicitudMapa.TryCrear(n, s, e, o, maxPuntos, out _, out _, out var errores);

        Assert.False(ok);
        Assert.True(errores.ContainsKey(campoEsperado));
    }

    [Fact]
    public async Task Caso_de_uso_consulta_puntos_normalizados_y_devuelve_en_coordenada_visible()
    {
        var fake = new CountingRainProvider();
        var r = await new ConsultarLluviaMapa(fake).EjecutarAsync(new AreaMapa(30, 10, 230, 150), 100, default);

        Assert.InRange(r.Puntos.Count, 1, 100);
        Assert.All(fake.Pedidos, p => Assert.InRange(p.Longitud, -180, 180));
        Assert.Contains(r.Puntos, p => p.Punto.Longitud > 180);
        Assert.Equal(fake.Pedidos.Count, fake.Pedidos.Distinct().Count());
    }

    [Fact]
    public async Task Proveedor_mapea_varias_coordenadas_y_normaliza_intervalo_de_15_min_a_mm_h()
    {
        const string json = """
        [
          {
            "current": { "time": 1796864400, "interval": 900, "precipitation": 0.5, "precipitation_probability": 80 }
          },
          {
            "current": { "time": 1796864400, "interval": 3600, "precipitation": 3.2, "precipitation_probability": 90 }
          }
        ]
        """;
        var handler = new StubHttpHandler(_ => new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent(json, Encoding.UTF8, "application/json"),
        });
        var provider = new OpenMeteoRainMapProvider(
            new HttpClient(handler) { BaseAddress = new Uri("https://api.open-meteo.com/") });

        var puntos = new[] { new GeoPoint(10.96, -74.80), new GeoPoint(4.61, -74.08) };
        var r = await provider.GetCurrentRainAsync(puntos, default);

        Assert.Equal(2, r.Count);
        // 0.5 mm en 900 s (15 min) = 2.0 mm/h
        Assert.Equal(2.0, r[0].PrecipitacionMmh);
        Assert.Equal(80, r[0].ProbabilidadPct);
        Assert.Equal(3.2, r[1].PrecipitacionMmh);
        Assert.Contains("latitude=10.96,4.61", handler.UltimaUri!.Query);
        Assert.Contains("longitude=-74.8,-74.08", handler.UltimaUri.Query);
    }

    [Fact]
    public async Task Cache_de_lluvia_mapa_dura_10_min_y_solo_pide_puntos_faltantes()
    {
        using var memory = new MemoryCache(new MemoryCacheOptions());
        var inner = new CountingRainProvider();
        var cached = new CachedRainMapProvider(inner, memory);

        Assert.Equal(TimeSpan.FromMinutes(10), CachedRainMapProvider.Ttl);

        var p1 = new GeoPoint(10.5, -74.5);
        var p2 = new GeoPoint(11.0, -75.0);
        var p3 = new GeoPoint(11.5, -75.5);

        await cached.GetCurrentRainAsync([p1, p2], default);
        await cached.GetCurrentRainAsync([p2, p3], default);

        Assert.Equal(2, inner.Llamadas);
        Assert.Equal([p1, p2, p3], inner.Pedidos);
    }

    [Fact]
    public async Task Controlador_devuelve_400_problem_details_cuando_el_rectangulo_es_invalido()
    {
        var ctrl = new MapaController(
            new ConsultarViento(null!),
            new ConsultarLluviaMapa(new CountingRainProvider()),
            new ConsultarCiclones(null!),
            new ObtenerLugarPorCoordenadas(new FakeReverseProvider(null)),
            TimeProvider.System,
            new FakeEnv());

        var resp = await ctrl.GetLluvia(10, 20, -60, -80, null, default);

        var bad = Assert.IsType<BadRequestObjectResult>(resp);
        var details = Assert.IsType<ValidationProblemDetails>(bad.Value);
        Assert.True(details.Errors.ContainsKey("norte"));
    }

    private sealed class FakeReverseProvider(LugarReverso? resultado) : IReverseGeocodingProvider
    {
        public Task<LugarReverso?> BuscarPorCoordenadasAsync(GeoPoint punto, CancellationToken ct) =>
            Task.FromResult(resultado);
    }

    [Fact]
    public void Reverso_mapea_ciudad_limpia_de_colombia_y_oceano_nulo()
    {
        const string barranquilla = """
        {
          "address": {
            "city": "Perímetro Urbano Barranquilla",
            "county": "Barranquilla",
            "state": "Atlántico",
            "country": "Colombia",
            "country_code": "co"
          }
        }
        """;
        using var doc = JsonDocument.Parse(barranquilla);
        var lugar = NominatimReverseGeocodingProvider.Mapear(doc.RootElement);

        Assert.NotNull(lugar);
        Assert.Equal("Barranquilla", lugar!.Nombre);
        Assert.Equal("Atlántico", lugar.Region);
        Assert.Equal("Colombia", lugar.Pais);
        Assert.Equal("CO", lugar.CodigoPais);

        using var oceano = JsonDocument.Parse("""{"error":"Unable to geocode"}""");
        Assert.Null(NominatimReverseGeocodingProvider.Mapear(oceano.RootElement));
    }

    [Fact]
    public async Task Controlador_lugar_devuelve_400_con_coordenadas_invalidas()
    {
        var ctrl = new MapaController(
            new ConsultarViento(null!),
            new ConsultarLluviaMapa(new CountingRainProvider()),
            new ConsultarCiclones(null!),
            new ObtenerLugarPorCoordenadas(new FakeReverseProvider(null)),
            TimeProvider.System,
            new FakeEnv());

        var resp = await ctrl.GetLugar(95, -200, default);

        var bad = Assert.IsType<BadRequestObjectResult>(resp);
        var details = Assert.IsType<ValidationProblemDetails>(bad.Value);
        Assert.True(details.Errors.ContainsKey("lat"));
        Assert.True(details.Errors.ContainsKey("lon"));
    }
}

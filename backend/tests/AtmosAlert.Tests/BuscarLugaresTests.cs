using System.Net;
using System.Text;
using System.Text.Json;
using AtmosAlert.Api.Controllers;
using AtmosAlert.Api.Validation;
using AtmosAlert.Application.Ports;
using AtmosAlert.Application.UseCases;
using AtmosAlert.Infrastructure.Weather;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Memory;

namespace AtmosAlert.Tests;

public class BuscarLugaresTests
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

    private sealed class CountingGeocodingProvider(Func<string, string?, int, IReadOnlyList<LugarEncontrado>> responder)
        : IGeocodingProvider
    {
        public int Llamadas { get; private set; }
        public List<(string Consulta, string? Pais, int Limite)> Historial { get; } = [];

        public Task<IReadOnlyList<LugarEncontrado>> BuscarAsync(
            string consulta, string? codigoPais, int limite, CancellationToken ct)
        {
            Llamadas++;
            Historial.Add((consulta, codigoPais, limite));
            return Task.FromResult(responder(consulta, codigoPais, limite));
        }
    }

    [Fact]
    public void Mapear_extrae_todos_los_campos_y_respeta_el_limite()
    {
        const string json = """
        {
          "results": [
            {
              "name": "Barranquilla",
              "admin1": "Atlántico",
              "country": "Colombia",
              "country_code": "co",
              "latitude": 10.96854,
              "longitude": -74.78132,
              "timezone": "America/Bogota"
            },
            {
              "name": "Singapur",
              "country": "Singapur",
              "country_code": "SG",
              "latitude": 1.28967,
              "longitude": 103.85007,
              "timezone": "Asia/Singapore"
            },
            {
              "name": "Extra",
              "admin1": "Otra",
              "country": "Otro",
              "country_code": "XX",
              "latitude": 1.0,
              "longitude": 2.0,
              "timezone": "UTC"
            }
          ]
        }
        """;

        using var doc = JsonDocument.Parse(json);
        var lugares = OpenMeteoGeocodingProvider.Mapear(doc.RootElement, maxResultados: 2);

        Assert.Equal(2, lugares.Count);

        Assert.Equal("Barranquilla", lugares[0].Nombre);
        Assert.Equal("Atlántico", lugares[0].Region);
        Assert.Equal("Colombia", lugares[0].Pais);
        Assert.Equal("CO", lugares[0].CodigoPais);
        Assert.Equal(10.96854, lugares[0].Latitud);
        Assert.Equal(-74.78132, lugares[0].Longitud);
        Assert.Equal("America/Bogota", lugares[0].ZonaHoraria);

        // Cuando falta admin1 (p. ej. ciudades-Estado) no falla y deja región vacía.
        Assert.Equal("Singapur", lugares[1].Nombre);
        Assert.Equal("", lugares[1].Region);
        Assert.Equal("SG", lugares[1].CodigoPais);
    }

    [Fact]
    public void Mapear_devuelve_vacio_cuando_open_meteo_omite_results()
    {
        using var doc = JsonDocument.Parse("""{"generationtime_ms": 0.12}""");
        var lugares = OpenMeteoGeocodingProvider.Mapear(doc.RootElement, maxResultados: 10);
        Assert.Empty(lugares);
    }

    [Fact]
    public void Mapear_lanza_error_si_open_meteo_responde_error_en_json()
    {
        using var doc = JsonDocument.Parse("""{"error": true, "reason": "Parámetro inválido"}""");
        var ex = Assert.Throws<HttpRequestException>(() =>
            OpenMeteoGeocodingProvider.Mapear(doc.RootElement, maxResultados: 10));
        Assert.Contains("Parámetro inválido", ex.Message);
    }

    [Fact]
    public async Task Proveedor_envia_parametros_reales_de_open_meteo_y_lanza_en_fallo_http()
    {
        var handler = new StubHttpHandler(_ => new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent(
                """{"results":[{"name":"Bogotá","admin1":"Bogotá D.C.","country":"Colombia","country_code":"CO","latitude":4.6097,"longitude":-74.0817,"timezone":"America/Bogota"}]}""",
                Encoding.UTF8, "application/json"),
        });
        var http = new HttpClient(handler) { BaseAddress = new Uri("https://geocoding-api.open-meteo.com/") };
        var proveedor = new OpenMeteoGeocodingProvider(http);

        var r = await proveedor.BuscarAsync("Bogotá", "co", 10, default);

        Assert.Single(r);
        Assert.NotNull(handler.UltimaUri);
        Assert.Equal("/v1/search", handler.UltimaUri!.AbsolutePath);
        Assert.Contains("name=Bogot%C3%A1", handler.UltimaUri.Query);
        Assert.Contains("count=10", handler.UltimaUri.Query);
        Assert.Contains("language=es", handler.UltimaUri.Query);
        Assert.Contains("countryCode=CO", handler.UltimaUri.Query);

        var fallo = new OpenMeteoGeocodingProvider(new HttpClient(new StubHttpHandler(
            _ => new HttpResponseMessage(HttpStatusCode.ServiceUnavailable)))
        { BaseAddress = new Uri("https://geocoding-api.open-meteo.com/") });

        await Assert.ThrowsAsync<HttpRequestException>(() => fallo.BuscarAsync("Bogotá", null, 10, default));
    }

    [Fact]
    public async Task Caso_de_uso_filtra_varios_paises_y_limita_a_10()
    {
        var datos = Enumerable.Range(1, 15).Select(i =>
            new LugarEncontrado($"Ciudad {i}", "Región", i % 2 == 0 ? "Colombia" : "España",
                i % 2 == 0 ? "CO" : "ES", i, -i, "UTC")).ToList();

        var stub = new CountingGeocodingProvider((_, _, _) => datos);
        var caso = new BuscarLugares(stub);

        var r = await caso.EjecutarAsync("Ciudad", ["CO", "AR"], default);

        Assert.Equal(7, r.Count);
        Assert.All(r, l => Assert.Equal("CO", l.CodigoPais));
        Assert.Null(stub.Historial[0].Pais);
        Assert.Equal(100, stub.Historial[0].Limite);
    }

    [Fact]
    public async Task Cache_guarda_24_horas_y_no_cachea_fallos()
    {
        using var memory = new MemoryCache(new MemoryCacheOptions());
        var inner = new CountingGeocodingProvider((_, _, _) =>
            [new LugarEncontrado("Cali", "Valle del Cauca", "Colombia", "CO", 3.43, -76.52, "America/Bogota")]);
        var cached = new CachedGeocodingProvider(inner, memory);

        Assert.Equal(TimeSpan.FromHours(24), CachedGeocodingProvider.Ttl);

        var a = await cached.BuscarAsync("  Cali ", "co", 10, default);
        var b = await cached.BuscarAsync("CALI", "CO", 10, default);

        Assert.Single(a);
        Assert.Single(b);
        Assert.Equal(1, inner.Llamadas);

        var fallaLuegoOk = 0;
        var intermitente = new CountingGeocodingProvider((_, _, _) =>
        {
            fallaLuegoOk++;
            if (fallaLuegoOk == 1) throw new HttpRequestException("caído");
            return [new LugarEncontrado("Lima", "Lima", "Perú", "PE", -12.04, -77.04, "America/Lima")];
        });
        var cachedIntermitente = new CachedGeocodingProvider(intermitente, memory);

        await Assert.ThrowsAsync<HttpRequestException>(() => cachedIntermitente.BuscarAsync("Lima", "PE", 10, default));
        var recuperado = await cachedIntermitente.BuscarAsync("Lima", "PE", 10, default);
        Assert.Single(recuperado);
        Assert.Equal(2, intermitente.Llamadas);
    }

    [Theory]
    [InlineData(null, null, "q")]
    [InlineData("", null, "q")]
    [InlineData("   ", null, "q")]
    [InlineData("a", null, "q")]
    [InlineData(" a ", null, "q")]
    [InlineData("123456789012345678901234567890123456789012345678901234567890123456789012345678901", null, "q")]
    [InlineData("Bogotá", "COL", "pais")]
    [InlineData("Bogotá", "12", "pais")]
    [InlineData("Bogotá", "C", "pais")]
    [InlineData("Bogotá", "CO,", "pais")]
    [InlineData("Bogotá", "CO,1A", "pais")]
    public void Validacion_rechaza_entradas_invalidas(string? q, string? pais, string campoEsperado)
    {
        var ok = SolicitudLugares.TryCrear(q, pais, out _, out _, out var errores);

        Assert.False(ok);
        Assert.True(errores.ContainsKey(campoEsperado));
    }

    [Theory]
    [InlineData("Bo", null, "Bo", new string[0])]
    [InlineData("  Barranquilla  ", "co", "Barranquilla", new[] { "CO" })]
    [InlineData("San José", "AR, co, mx, CO", "San José", new[] { "AR", "CO", "MX" })]
    public void Validacion_acepta_y_normaliza_entradas_validas(
        string q, string? pais, string qEsperada, string[] paisesEsperados)
    {
        var ok = SolicitudLugares.TryCrear(q, pais, out var consulta, out var codigos, out var errores);

        Assert.True(ok);
        Assert.Empty(errores);
        Assert.Equal(qEsperada, consulta);
        Assert.Equal(paisesEsperados, codigos);
    }

    [Fact]
    public async Task Controlador_devuelve_problem_details_400_si_la_busqueda_es_invalida()
    {
        var ctrl = new LugaresController(
            new BuscarLugares(new CountingGeocodingProvider((_, _, _) => [])),
            new ObtenerLugarPorCoordenadas(new FakeReverseProvider(null)));

        var resp = await ctrl.Buscar("a", "COL", default);

        var bad = Assert.IsType<BadRequestObjectResult>(resp);
        var details = Assert.IsType<ValidationProblemDetails>(bad.Value);
        Assert.True(details.Errors.ContainsKey("q"));
        Assert.True(details.Errors.ContainsKey("pais"));
    }

    private sealed class FakeReverseProvider(LugarReverso? lugar) : IReverseGeocodingProvider
    {
        public Task<LugarReverso?> BuscarPorCoordenadasAsync(AtmosAlert.Domain.ValueObjects.GeoPoint punto, CancellationToken ct) =>
            Task.FromResult(lugar);
    }

    [Fact]
    public void Reverso_mapea_ciudad_y_oceano_nulo()
    {
        using var doc = JsonDocument.Parse("""
        {
          "address": {
            "city": "Perímetro Urbano Barranquilla",
            "county": "Barranquilla",
            "state": "Atlántico",
            "country": "Colombia",
            "country_code": "co"
          }
        }
        """);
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
    public async Task Reverso_solicita_zoom_15_y_combina_barrio_con_ciudad()
    {
        const string villaCountry = """
        {
          "addresstype": "neighbourhood",
          "name": "Villa Country",
          "address": {
            "neighbourhood": "Villa Country",
            "city_district": "Localidad Norte - Centro Histórico",
            "city": "Perímetro Urbano Barranquilla",
            "county": "Barranquilla",
            "state": "Atlántico",
            "country": "Colombia",
            "country_code": "co"
          }
        }
        """;
        var handler = new StubHttpHandler(_ => new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent(villaCountry, Encoding.UTF8, "application/json"),
        });
        var http = new HttpClient(handler) { BaseAddress = new Uri("https://nominatim.openstreetmap.org/") };
        var proveedor = new NominatimReverseGeocodingProvider(http);

        var lugar = await proveedor.BuscarPorCoordenadasAsync(
            new AtmosAlert.Domain.ValueObjects.GeoPoint(11.004, -74.805), default);

        Assert.NotNull(handler.UltimaUri);
        Assert.Contains("zoom=15", handler.UltimaUri!.Query);
        Assert.NotNull(lugar);
        Assert.Equal("Villa Country, Barranquilla", lugar!.Nombre);
        Assert.Equal("Atlántico", lugar.Region);
        Assert.Equal("Colombia", lugar.Pais);
        Assert.Equal("CO", lugar.CodigoPais);
    }

    [Fact]
    public void OpenMeteo_incluye_admin2_en_region_para_barrios_o_comunas()
    {
        const string json = """
        {
          "results": [
            {
              "name": "Ríomar",
              "admin1": "Atlántico",
              "admin2": "Barranquilla",
              "country": "Colombia",
              "country_code": "CO",
              "latitude": 11.02579,
              "longitude": -74.81672,
              "timezone": "America/Bogota"
            }
          ]
        }
        """;

        using var doc = JsonDocument.Parse(json);
        var lugares = OpenMeteoGeocodingProvider.Mapear(doc.RootElement, 10);

        Assert.Single(lugares);
        Assert.Equal("Ríomar", lugares[0].Nombre);
        Assert.Equal("Barranquilla, Atlántico", lugares[0].Region);
    }

    [Fact]
    public void Nominatim_busqueda_mapea_barrios_filtra_calles_y_deduplica_cercanos()
    {
        const string json = """
        [
          {
            "lat": "11.0109",
            "lon": "-74.8334",
            "category": "boundary",
            "type": "administrative",
            "addresstype": "neighbourhood",
            "name": "Villa Santos",
            "address": {
              "neighbourhood": "Villa Santos",
              "suburb": "Localidad Riomar",
              "city": "Perímetro Urbano Barranquilla",
              "county": "Barranquilla",
              "state": "Atlántico",
              "country": "Colombia",
              "country_code": "co"
            }
          },
          {
            "lat": "11.0108",
            "lon": "-74.8340",
            "category": "place",
            "type": "neighbourhood",
            "addresstype": "neighbourhood",
            "name": "Villa Santos",
            "address": {
              "neighbourhood": "Villa Santos",
              "city": "Perímetro Urbano Barranquilla",
              "county": "Barranquilla",
              "state": "Atlántico",
              "country": "Colombia",
              "country_code": "co"
            }
          },
          {
            "lat": "11.0100",
            "lon": "-74.8300",
            "category": "highway",
            "type": "residential",
            "addresstype": "residential",
            "name": "Villa Santos",
            "address": {
              "road": "Villa Santos",
              "city": "Barranquilla",
              "state": "Atlántico",
              "country": "Colombia",
              "country_code": "co"
            }
          }
        ]
        """;

        using var doc = JsonDocument.Parse(json);
        var lugares = NominatimGeocodingProvider.Mapear(doc.RootElement, 10);

        Assert.Single(lugares);
        Assert.Equal("Villa Santos", lugares[0].Nombre);
        Assert.Equal("Barranquilla, Atlántico", lugares[0].Region);
        Assert.Equal("Colombia", lugares[0].Pais);
        Assert.Equal("CO", lugares[0].CodigoPais);
    }

    [Fact]
    public async Task CompositeGeocoding_complementa_con_barrios_y_no_oculta_fallos()
    {
        var sinOpenMeteo = new CountingGeocodingProvider((_, _, _) => []);
        var barrioNominatim = new CountingGeocodingProvider((_, _, _) =>
            [new LugarEncontrado("El Prado", "Barranquilla, Atlántico", "Colombia", "CO", 10.9978, -74.7969, "UTC")]);

        var compuesto = new CompositeGeocodingProvider(sinOpenMeteo, barrioNominatim);
        var encontrados = await compuesto.BuscarAsync("El Prado Barranquilla", "CO", 10, default);

        Assert.Single(encontrados);
        Assert.Equal("El Prado", encontrados[0].Nombre);
        Assert.Equal(1, barrioNominatim.Llamadas);

        // Si Open-Meteo falla, se propaga el error sin ocultarlo.
        var openMeteoFalla = new CountingGeocodingProvider((_, _, _) => throw new HttpRequestException("caído"));
        await Assert.ThrowsAsync<HttpRequestException>(() =>
            new CompositeGeocodingProvider(openMeteoFalla, barrioNominatim).BuscarAsync("Barranquilla", "CO", 10, default));

        // Si Open-Meteo no encontró nada y el complemento falla, se propaga el error claramente.
        var nominatimFalla = new CountingGeocodingProvider((_, _, _) => throw new HttpRequestException("nominatim caído"));
        await Assert.ThrowsAsync<HttpRequestException>(() =>
            new CompositeGeocodingProvider(sinOpenMeteo, nominatimFalla).BuscarAsync("El Prado Barranquilla", "CO", 10, default));
    }
}

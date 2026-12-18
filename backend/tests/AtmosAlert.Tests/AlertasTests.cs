using System.Net;
using System.Text;
using System.Text.Json;
using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Services;
using AtmosAlert.Domain.ValueObjects;
using AtmosAlert.Infrastructure.Services;
using AtmosAlert.Infrastructure.Weather;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging.Abstractions;

namespace AtmosAlert.Tests;

public class AlertasTests
{
    private sealed class FakeTraductor(Func<string, string> fn) : ITraductorTexto
    {
        public int Llamadas { get; private set; }
        public Task<string> TraducirAsync(string textoEn, CancellationToken ct)
        {
            Llamadas++;
            return Task.FromResult(fn(textoEn));
        }
    }

    [Fact]
    public void Mapear_prioriza_effective_sobre_onset_futuro_para_no_ocultar_alertas_activas()
    {
        const string json = """
        {
          "features": [
            {
              "properties": {
                "id": "nws-winter-1",
                "effective": "2026-12-09T09:57:00-08:00",
                "onset": "2026-12-10T13:00:00-08:00",
                "expires": "2026-12-10T02:00:00-08:00",
                "ends": "2026-12-11T22:00:00-08:00",
                "event": "Winter Storm Warning",
                "severity": "Moderate",
                "urgency": "Immediate",
                "certainty": "Observed",
                "headline": "Winter Storm Warning issued December 9 at 9:57AM PST until December 11 at 10:00PM PST",
                "areaDesc": "North Oregon Cascades; South Washington Cascades"
              }
            }
          ]
        }
        """;

        using var doc = JsonDocument.Parse(json);
        var res = NwsAlertProvider.Mapear(doc.RootElement);
        var alerta = Assert.Single(res.Alertas);

        // El aviso ya entró en vigor el 9 de diciembre a las 21:19 PST (antes del onset del día 10).
        var ahora = new DateTimeOffset(2026, 12, 9, 21, 19, 0, TimeSpan.FromHours(-8));
        Assert.Equal(new DateTimeOffset(2026, 12, 9, 9, 57, 0, TimeSpan.FromHours(-8)), alerta.Inicio);
        Assert.True(alerta.EstaVigente(ahora));
        Assert.Equal("Aviso de tormenta invernal", alerta.Evento);
        Assert.Equal("Winter Storm Warning", alerta.EventoOriginal);
        Assert.Equal("aviso", alerta.Tipo);
        Assert.Equal("Moderada", alerta.Severidad);
        Assert.Equal("Inmediata", alerta.Urgencia);
        Assert.Equal("Observada", alerta.Certeza);
        Assert.Equal("invierno", alerta.Categoria);
        Assert.Equal("UTC-08:00", alerta.ZonaHorariaNws);
        Assert.False(string.IsNullOrWhiteSpace(alerta.Descripcion));
        Assert.False(string.IsNullOrWhiteSpace(alerta.Recomendacion));
        Assert.StartsWith("Aviso de tormenta invernal", alerta.Titular);
    }

    [Fact]
    public void Mapear_usa_sent_o_onset_cuando_falta_effective()
    {
        const string json = """
        {
          "features": [
            {
              "properties": {
                "sent": "2026-12-09T20:00:00-08:00",
                "onset": "2026-12-10T08:00:00-08:00",
                "expires": "2026-12-10T20:00:00-08:00",
                "event": "Wind Advisory",
                "severity": "Moderate",
                "urgency": "Expected",
                "certainty": "Likely"
              }
            }
          ]
        }
        """;

        using var doc = JsonDocument.Parse(json);
        var res = NwsAlertProvider.Mapear(doc.RootElement);
        var alerta = Assert.Single(res.Alertas);
        var ahora = new DateTimeOffset(2026, 12, 9, 21, 0, 0, TimeSpan.FromHours(-8));

        Assert.True(alerta.EstaVigente(ahora));
        Assert.Equal("Aviso de viento", alerta.Evento);
        Assert.Equal("aviso_informativo", alerta.Tipo);
        Assert.Equal("viento", alerta.Categoria);
        Assert.Equal("Esperada", alerta.Urgencia);
        Assert.Equal("Probable", alerta.Certeza);
    }

    [Theory]
    [InlineData("Flood Watch", "Severe", "Future", "Possible", "Vigilancia de inundaciones", "Severa", "Futura", "Posible", "inundacion", "vigilancia")]
    [InlineData("Flood Advisory", "Minor", "Expected", "Likely", "Aviso de inundación", "Menor", "Esperada", "Probable", "inundacion", "aviso_informativo")]
    [InlineData("Tornado Watch", "Extreme", "Immediate", "Observed", "Vigilancia de tornado", "Extrema", "Inmediata", "Observada", "tornado", "vigilancia")]
    [InlineData("Tornado Warning", "Extreme", "Immediate", "Observed", "Aviso de tornado", "Extrema", "Inmediata", "Observada", "tornado", "aviso")]
    [InlineData("Flash Flood Warning", "Severe", "Immediate", "Observed", "Aviso de inundación repentina", "Severa", "Inmediata", "Observada", "inundacion", "aviso")]
    [InlineData("Severe Thunderstorm Warning", "Severe", "Immediate", "Observed", "Aviso de tormenta severa", "Severa", "Inmediata", "Observada", "tormenta", "aviso")]
    [InlineData("Heat Advisory", "Moderate", "Expected", "Likely", "Aviso de calor", "Moderada", "Esperada", "Probable", "calor", "aviso_informativo")]
    [InlineData("Hurricane Warning", "Extreme", "Expected", "Observed", "Aviso de huracán", "Extrema", "Esperada", "Observada", "ciclon", "aviso")]
    public void Mapear_traduce_diccionarios_y_asigna_categoria_y_tipo(
        string eventoNws, string severidadNws, string urgenciaNws, string certezaNws,
        string eventoEs, string severidadEs, string urgenciaEs, string certezaEs,
        string categoriaEsperada, string tipoEsperado)
    {
        var json = $$"""
        {
          "features": [
            {
              "properties": {
                "effective": "2026-12-14T06:00:00Z",
                "expires": "2026-12-15T06:00:00Z",
                "event": "{{eventoNws}}",
                "severity": "{{severidadNws}}",
                "urgency": "{{urgenciaNws}}",
                "certainty": "{{certezaNws}}",
                "headline": "{{eventoNws}} issued December 14",
                "areaDesc": "Sumter, FL"
              }
            }
          ]
        }
        """;

        using var doc = JsonDocument.Parse(json);
        var res = NwsAlertProvider.Mapear(doc.RootElement);
        var alerta = Assert.Single(res.Alertas);

        Assert.Equal(eventoEs, alerta.Evento);
        Assert.Equal(severidadEs, alerta.Severidad);
        Assert.Equal(urgenciaEs, alerta.Urgencia);
        Assert.Equal(certezaEs, alerta.Certeza);
        Assert.Equal(categoriaEsperada, alerta.Categoria);
        Assert.Equal(tipoEsperado, alerta.Tipo);
        Assert.DoesNotContain("issued", alerta.Titular, StringComparison.OrdinalIgnoreCase);
        Assert.False(string.IsNullOrWhiteSpace(alerta.Descripcion));
        Assert.False(string.IsNullOrWhiteSpace(alerta.Recomendacion));
    }

    [Fact]
    public void Normalizador_quita_mayusculas_sostenidas_separa_parrafos_y_convierte_unidades()
    {
        const string crudo = "STRONG WINDS UP TO 50 MPH AND HEAVY RAINFALL OF 2 INCHES.\nTEMP AROUND 95 F.\n\nSEEK SHELTER INDOORS.";
        var limpio = NormalizadorAlertasNws.NormalizarTexto(crudo);
        var conUnidades = NormalizadorAlertasNws.ConvertirUnidades(limpio);

        Assert.DoesNotContain("SEEK SHELTER", conUnidades);
        Assert.Contains("\n\n", conUnidades);
        Assert.Contains("80 km/h", conUnidades);
        Assert.Contains("51 mm", conUnidades);
        Assert.Contains("35 °C", conUnidades);
    }

    [Fact]
    public async Task ServicioTraduccion_cachea_por_id_de_alerta_y_conserva_original()
    {
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var fake = new FakeTraductor(t => $"ES:{t}");
        var servicio = new ServicioTraduccionAlertas(fake, cache, NullLogger<ServicioTraduccionAlertas>.Instance);

        const string json = """
        {
          "features": [
            {
              "properties": {
                "id": "urn:oid:nws:123",
                "effective": "2026-12-14T06:00:00Z",
                "expires": "2026-12-15T06:00:00Z",
                "event": "Tornado Watch",
                "severity": "Extreme",
                "urgency": "Immediate",
                "certainty": "Observed",
                "description": "TORNADOES POSSIBLE WITH WIND GUSTS 60 MPH.",
                "instruction": "IDENTIFY A SAFE SHELTER NOW.",
                "areaDesc": "Sedgwick, KS"
              }
            }
          ]
        }
        """;

        using var doc = JsonDocument.Parse(json);
        var primera = Assert.Single((await NwsAlertProvider.MapearAsync(doc.RootElement, servicio)).Alertas);
        var segunda = Assert.Single((await NwsAlertProvider.MapearAsync(doc.RootElement, servicio)).Alertas);

        Assert.Equal(2, fake.Llamadas); // 1 description + 1 instruction; segunda llamada sale de caché
        Assert.True(primera.TraduccionAutomatica);
        Assert.False(primera.TraduccionFallida);
        Assert.StartsWith("ES:", primera.Descripcion);
        Assert.Contains("97 km/h", primera.Descripcion);
        Assert.Contains("WIND GUSTS 60 MPH", primera.DescripcionOriginal, StringComparison.OrdinalIgnoreCase);
        Assert.Equal(primera.Descripcion, segunda.Descripcion);
    }

    [Fact]
    public async Task ServicioTraduccion_hace_fallback_a_ingles_con_aviso_si_proveedor_falla()
    {
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var fake = new FakeTraductor(_ => throw new HttpRequestException("Proveedor caído"));
        var servicio = new ServicioTraduccionAlertas(fake, cache, NullLogger<ServicioTraduccionAlertas>.Instance);

        const string json = """
        {
          "features": [
            {
              "properties": {
                "id": "urn:oid:nws:999",
                "effective": "2026-12-14T06:00:00Z",
                "expires": "2026-12-15T06:00:00Z",
                "event": "Severe Thunderstorm Warning",
                "severity": "Severe",
                "description": "DAMAGING WINDS UP TO 65 MPH EXPECTED.",
                "instruction": "STAY INSIDE AWAY FROM WINDOWS."
              }
            }
          ]
        }
        """;

        using var doc = JsonDocument.Parse(json);
        var alerta = Assert.Single((await NwsAlertProvider.MapearAsync(doc.RootElement, servicio)).Alertas);

        Assert.True(alerta.TraduccionFallida);
        Assert.False(alerta.TraduccionAutomatica);
        Assert.Contains("Damaging winds up to 65 mph", alerta.Descripcion);
        Assert.Contains("105 km/h", alerta.Descripcion);
        Assert.Contains("Stay inside away from windows", alerta.Recomendacion);
    }

    private sealed class StubNwsHandler(Func<int, HttpResponseMessage> fn) : HttpMessageHandler
    {
        public int Intentos { get; private set; }
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            Intentos++;
            return Task.FromResult(fn(Intentos));
        }
    }

    [Fact]
    public async Task GetActiveAsync_reintenta_una_vez_ante_fallo_transitorio()
    {
        var handler = new StubNwsHandler(intento =>
        {
            if (intento == 1)
                throw new TaskCanceledException("Timeout transitorio");
            return new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent("""{"features":[]}""", Encoding.UTF8, "application/json"),
            };
        });

        var http = new HttpClient(handler) { BaseAddress = new Uri("https://api.weather.gov/") };
        var proveedor = new NwsAlertProvider(http);

        var res = await proveedor.GetActiveAsync(new GeoPoint(28.67, -82.08), CancellationToken.None);

        Assert.Equal(2, handler.Intentos);
        Assert.Equal(AtmosAlert.Domain.Entities.EstadoAlertas.Ok, res.Estado);
    }

    [Fact]
    public async Task TraductorNwsTextoProvider_traduce_texto_libre_y_conserva_encabezados_y_unidades_en_espanol()
    {
        var handler = new StubNwsHandler(_ => new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent(
                """{"responseData":{"translatedText":"Se espera nieve ligera hasta 4 pulgadas.","match":0.9},"responseStatus":200}""",
                Encoding.UTF8,
                "application/json"),
        });
        var http = new HttpClient(handler);
        var traductor = new TraductorNwsTextoProvider(http);

        var res = await traductor.TraducirAsync("* WHAT...Light snow up to 4 inches.", CancellationToken.None);
        var conUnidades = NormalizadorAlertasNws.ConvertirUnidades(res);

        Assert.Equal(1, handler.Intentos);
        Assert.StartsWith("• Qué está ocurriendo:", conUnidades);
        Assert.Contains("102 mm", conUnidades);
    }

    [Fact]
    public async Task TraductorNwsTextoProvider_divide_bloques_largos_y_falla_si_cuota_agotada()
    {
        var handlerDiv = new StubNwsHandler(intento => new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent(
                $$"""{"responseData":{"translatedText":"Segmento {{intento}}."},"responseStatus":200}""",
                Encoding.UTF8,
                "application/json"),
        });
        var textoLargo = string.Join(" ", Enumerable.Repeat("Hazardous winter travel conditions continue across northern counties.", 8));
        var traductorDiv = new TraductorNwsTextoProvider(new HttpClient(handlerDiv));

        var traducido = await traductorDiv.TraducirAsync(textoLargo, CancellationToken.None);

        Assert.True(handlerDiv.Intentos >= 2);
        Assert.Contains("Segmento 1.", traducido);
        Assert.Contains("Segmento 2.", traducido);

        var handlerCuota = new StubNwsHandler(_ => new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent(
                """{"responseData":{"translatedText":"LIMIT"},"responseStatus":429,"quotaFinished":true}""",
                Encoding.UTF8,
                "application/json"),
        });
        var traductorCuota = new TraductorNwsTextoProvider(new HttpClient(handlerCuota));

        await Assert.ThrowsAsync<InvalidOperationException>(
            () => traductorCuota.TraducirAsync("Slow down while traveling.", CancellationToken.None));
    }
}

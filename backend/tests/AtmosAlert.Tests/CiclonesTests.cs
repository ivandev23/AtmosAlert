using System.Net;
using System.Text;
using AtmosAlert.Application.Ports;
using AtmosAlert.Application.UseCases;
using AtmosAlert.Domain.Entities;
using AtmosAlert.Domain.Services;
using AtmosAlert.Domain.ValueObjects;
using AtmosAlert.Infrastructure.Weather;
using Microsoft.Extensions.Logging.Abstractions;

namespace AtmosAlert.Tests;

public class CiclonesTests
{
    private static readonly DateTimeOffset Ahora = new(2026, 10, 20, 12, 0, 0, TimeSpan.Zero);

    [Theory]
    [InlineData(50, CategoriaCiclon.DepresionTropical)]
    [InlineData(63, CategoriaCiclon.TormentaTropical)]
    [InlineData(118, CategoriaCiclon.TormentaTropical)]
    [InlineData(119, CategoriaCiclon.Categoria1)]
    [InlineData(160, CategoriaCiclon.Categoria2)]
    [InlineData(200, CategoriaCiclon.Categoria3)]
    [InlineData(230, CategoriaCiclon.Categoria4)]
    [InlineData(252, CategoriaCiclon.Categoria5)]
    public void Clasifica_con_Saffir_Simpson(double kmh, CategoriaCiclon esperada) =>
        Assert.Equal(esperada, ClasificacionCiclon.Categoria(kmh));

    private static PuntoTrayectoria P(int horas, double kmh, bool pronostico = false) =>
        new(new GeoPoint(20 + horas / 24.0, -60 - horas / 24.0), Ahora.AddHours(horas), kmh, null, null, pronostico);

    private static CiclonTropical Ciclon(string id, params PuntoTrayectoria[] puntos) =>
        new(id, id, "NHC", NivelAlertaCiclon.Verde, puntos, [], null);

    private sealed class FakeCiclones(params CiclonTropical[] lista) : ICycloneProvider
    {
        public Task<IReadOnlyList<CiclonTropical>> GetRecientesAsync(DateTimeOffset ahora, CancellationToken ct) =>
            Task.FromResult<IReadOnlyList<CiclonTropical>>(lista);
    }

    [Fact]
    public void La_posicion_actual_es_el_ultimo_aviso_observado_no_el_pronostico()
    {
        var c = Ciclon("a", P(-12, 100), P(-6, 130), P(12, 160, pronostico: true));
        Assert.Equal(130, c.Actual!.VientoKmh);
        Assert.Equal(CategoriaCiclon.Categoria1, c.Actual.Categoria);
        Assert.Single(c.Pronosticados);
    }

    [Fact]
    public async Task Solo_devuelve_activos_ordenados_por_intensidad()
    {
        var debil = Ciclon("debil", P(-6, 70));
        var fuerte = Ciclon("fuerte", P(-3, 200));
        var viejo = Ciclon("viejo", P(-48, 250)); // sin avisos en 24 h
        var r = await new ConsultarCiclones(new FakeCiclones(debil, viejo, fuerte)).EjecutarAsync(Ahora, default);

        Assert.Equal(["fuerte", "debil"], r.Select(c => c.Id));
    }

    [Fact]
    public void Revisar_una_fecha_pasada_quita_avisos_posteriores_y_su_pronostico()
    {
        var c = Ciclon("a", P(-6, 100), P(6, 150), P(30, 180, pronostico: true));
        var recortado = ConsultarCiclones.HastaAhora(c, Ahora);

        Assert.Equal(100, recortado.Actual!.VientoKmh);
        Assert.Empty(recortado.Pronosticados);
    }

    private sealed class StubHttpHandler(Func<Uri, HttpResponseMessage> responder) : HttpMessageHandler
    {
        public List<Uri> Uris { get; } = [];

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            Uris.Add(request.RequestUri!);
            return Task.FromResult(responder(request.RequestUri!));
        }
    }

    private sealed class AsyncStubHttpHandler(Func<Uri, CancellationToken, Task<HttpResponseMessage>> responder) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
            responder(request.RequestUri!, cancellationToken);
    }

    [Fact]
    public async Task Gdacs_incluye_alertlevel_green_y_conserva_ciclon_si_falla_el_cono()
    {
        var handler = new StubHttpHandler(uri =>
        {
            if (uri.AbsolutePath == "/xml/rss.xml")
                return new HttpResponseMessage(HttpStatusCode.ServiceUnavailable);
            if (uri.AbsolutePath.Contains("geteventlist/SEARCH"))
            {
                const string lista = """
                {
                  "features": [
                    {
                      "properties": {
                        "eventid": 1001353,
                        "eventname": "BERTRAND-27",
                        "source": "JTWC",
                        "alertlevel": "Green",
                        "iscurrent": "true",
                        "todate": "2026-10-20T06:00:00",
                        "url": {
                          "details": "https://www.gdacs.org/details/1001353",
                          "geometry": "https://www.gdacs.org/geometry/1001353"
                        }
                      }
                    }
                  ]
                }
                """;
                return new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new StringContent(lista, Encoding.UTF8, "application/json"),
                };
            }
            if (uri.AbsolutePath == "/details/1001353")
            {
                const string det = """
                {
                  "properties": {
                    "impacts": [
                      { "resource": { "timeline": "https://www.gdacs.org/timeline/828502" } }
                    ]
                  }
                }
                """;
                return new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new StringContent(det, Encoding.UTF8, "application/json"),
                };
            }
            if (uri.AbsolutePath == "/timeline/828502")
            {
                const string tl = """
                {
                  "channel": {
                    "item": [
                      {
                        "advisory_datetime": "20 Oct 2026 06:00",
                        "latitude": "-15.5",
                        "longitude": "74.2",
                        "wind_speed": "55.0",
                        "actual": "True"
                      }
                    ]
                  }
                }
                """;
                return new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new StringContent(tl, Encoding.UTF8, "application/json"),
                };
            }
            return new HttpResponseMessage(HttpStatusCode.GatewayTimeout);
        });

        var http = new HttpClient(handler) { BaseAddress = new Uri("https://www.gdacs.org/") };
        var proveedor = new GdacsCycloneProvider(http, NullLogger<GdacsCycloneProvider>.Instance);

        var res = await proveedor.GetRecientesAsync(Ahora, default);

        Assert.Contains(handler.Uris, u => u.Query.Contains("alertlevel=Green,Orange,Red"));
        var ciclon = Assert.Single(res);
        Assert.Equal("Bertrand", ciclon.Nombre);
        Assert.Equal(NivelAlertaCiclon.Verde, ciclon.Alerta);
        Assert.Empty(ciclon.Cono);
        Assert.Equal(198, ciclon.Actual!.VientoKmh);
    }

    [Fact]
    public async Task Gdacs_lee_ciclones_rapido_desde_rss_y_all_inpData_xml()
    {
        var handler = new StubHttpHandler(uri =>
        {
            if (uri.AbsolutePath == "/xml/rss.xml")
            {
                const string rss = """
                <?xml version="1.0" encoding="utf-8"?>
                <rss version="2.0" xmlns:gdacs="http://www.gdacs.org">
                  <channel>
                    <item>
                      <link>http://www.gdacs.org/report.aspx?eventtype=TC&amp;eventid=1001355</link>
                      <gdacs:eventtype>TC</gdacs:eventtype>
                      <gdacs:eventid>1001355</gdacs:eventid>
                      <gdacs:episodeid>5</gdacs:episodeid>
                      <gdacs:eventname>KAANI-26</gdacs:eventname>
                      <gdacs:alertlevel>Green</gdacs:alertlevel>
                      <gdacs:iscurrent>true</gdacs:iscurrent>
                      <gdacs:todate>Tue, 20 Oct 2026 06:00:00 GMT</gdacs:todate>
                      <gdacs:resources>
                        <gdacs:resource id="event_rss" url="http://www.gdacs.org//datareport/resources/TC/1001355/rss_1001355.xml" type="rss" />
                      </gdacs:resources>
                    </item>
                  </channel>
                </rss>
                """;
                return new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new StringContent(rss, Encoding.UTF8, "application/xml"),
                };
            }
            if (uri.AbsolutePath == "/datareport/resources/TC/1001355/rss_1001355.xml")
            {
                const string evRss = """
                <rss version="2.0" xmlns:gdacs="http://www.gdacs.org">
                  <channel>
                    <item>
                      <gdacs:resources>
                        <gdacs:resource id="cyclone_timeline" url="https://webcritech.jrc.ec.europa.eu/ModellingOutput/GDACS/cycloneSurgeVM/1001355_JTWC/5/all_inpData.xml" type="xml" />
                        <gdacs:resource id="jsonEvent" url="https://www.gdacs.org/contentdata/resources/TC/1001355/geojson_1001355_5.geojson" type="geojson" />
                      </gdacs:resources>
                    </item>
                  </channel>
                </rss>
                """;
                return new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new StringContent(evRss, Encoding.UTF8, "application/xml"),
                };
            }
            if (uri.AbsolutePath.EndsWith("/all_inpData.xml"))
            {
                const string xml = """
                <rss version="2.0"><channel>
                  <item>
                    <advisory_datetime>20 Oct 2026 06:00</advisory_datetime>
                    <latitude>1.4</latitude>
                    <longitude>78.9</longitude>
                    <wind_speed>33.436</wind_speed>
                    <wind_gusts>41.0</wind_gusts>
                    <pressure>990</pressure>
                    <actual>True</actual>
                  </item>
                  <item>
                    <advisory_datetime>21 Oct 2026 06:00</advisory_datetime>
                    <latitude>2.1</latitude>
                    <longitude>74.0</longitude>
                    <wind_speed>35.0</wind_speed>
                    <wind_gusts>0</wind_gusts>
                    <pressure>0</pressure>
                    <actual>False</actual>
                  </item>
                </channel></rss>
                """;
                return new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new StringContent(xml, Encoding.UTF8, "application/xml"),
                };
            }
            const string geo = """{"features":[{"properties":{"Class":"Poly_Cones"},"geometry":{"type":"Polygon","coordinates":[[[78.0,1.0],[79.0,2.0],[78.0,1.0]]]}}]}""";
            return new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent(geo, Encoding.UTF8, "application/json"),
            };
        });

        var http = new HttpClient(handler) { BaseAddress = new Uri("https://www.gdacs.org/") };
        var proveedor = new GdacsCycloneProvider(http, NullLogger<GdacsCycloneProvider>.Instance);

        var res = await proveedor.GetRecientesAsync(Ahora, default);

        var c = Assert.Single(res);
        Assert.Equal("Kaani", c.Nombre);
        Assert.Equal("JTWC", c.Agencia);
        Assert.Equal(120.4, c.Actual!.VientoKmh);
        Assert.Single(c.Pronosticados);
        Assert.Equal(3, c.Cono.Count);
        Assert.DoesNotContain(handler.Uris, u => u.AbsolutePath.Contains("SEARCH"));
    }

    [Fact]
    public async Task Gdacs_lanza_si_fallan_todos_los_detalles_en_lugar_de_devolver_vacio()
    {
        var handler = new StubHttpHandler(uri =>
        {
            if (uri.AbsolutePath == "/xml/rss.xml")
            {
                const string rss = """
                <rss version="2.0" xmlns:gdacs="http://www.gdacs.org">
                  <channel><item>
                    <gdacs:eventtype>TC</gdacs:eventtype>
                    <gdacs:eventid>1001353</gdacs:eventid>
                    <gdacs:eventname>BERTRAND-27</gdacs:eventname>
                    <gdacs:iscurrent>true</gdacs:iscurrent>
                  </item></channel>
                </rss>
                """;
                return new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new StringContent(rss, Encoding.UTF8, "application/xml"),
                };
            }
            return new HttpResponseMessage(HttpStatusCode.GatewayTimeout);
        });

        var http = new HttpClient(handler) { BaseAddress = new Uri("https://www.gdacs.org/") };
        var proveedor = new GdacsCycloneProvider(http, NullLogger<GdacsCycloneProvider>.Instance);

        await Assert.ThrowsAsync<HttpRequestException>(() => proveedor.GetRecientesAsync(Ahora, default));
    }

    [Fact]
    public async Task Gdacs_usa_trayectoria_de_geojson_si_falla_all_inpData_xml()
    {
        var handler = new StubHttpHandler(uri =>
        {
            if (uri.AbsolutePath == "/xml/rss.xml")
            {
                const string rss = """
                <rss version="2.0" xmlns:gdacs="http://www.gdacs.org">
                  <channel><item>
                    <gdacs:eventtype>TC</gdacs:eventtype>
                    <gdacs:eventid>1001353</gdacs:eventid>
                    <gdacs:episodeid>28</gdacs:episodeid>
                    <gdacs:eventname>BERTRAND-27</gdacs:eventname>
                    <gdacs:alertlevel>Green</gdacs:alertlevel>
                    <gdacs:iscurrent>true</gdacs:iscurrent>
                    <gdacs:todate>Tue, 20 Oct 2026 06:00:00 GMT</gdacs:todate>
                  </item></channel>
                </rss>
                """;
                return new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new StringContent(rss, Encoding.UTF8, "application/xml"),
                };
            }
            if (uri.AbsolutePath == "/datareport/resources/TC/1001353/rss_1001353.xml")
            {
                const string evRss = """
                <rss version="2.0" xmlns:gdacs="http://www.gdacs.org">
                  <channel><item><gdacs:resources>
                    <gdacs:resource id="cyclone_timeline" url="https://webcritech.jrc.ec.europa.eu/ModellingOutput/GDACS/cycloneSurgeVM/1001353_RSMC/28/all_inpData.xml" type="xml" />
                    <gdacs:resource id="jsonEvent" url="https://www.gdacs.org/contentdata/resources/TC/1001353/geojson_1001353_28.geojson" type="geojson" />
                  </gdacs:resources></item></channel>
                </rss>
                """;
                return new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new StringContent(evRss, Encoding.UTF8, "application/xml"),
                };
            }
            if (uri.AbsolutePath.EndsWith("/all_inpData.xml"))
                throw new HttpRequestException("Connection reset by peer");

            const string geo = """
            {
              "features": [
                {
                  "properties": { "Class": "Point_Centroid", "todate": "20 Oct 2026 06:00:00" }
                },
                {
                  "properties": {
                    "Class": "Point_0",
                    "latitude": "-7.32",
                    "longitude": "79.83",
                    "windspeed": "232.22",
                    "windgusts": "287.04",
                    "pressure": "936",
                    "trackdate": "20/10/2026 06:00:00"
                  }
                },
                {
                  "properties": {
                    "Class": "Point_1",
                    "latitude": "-7.88",
                    "longitude": "79.19",
                    "windspeed": "221.66",
                    "windgusts": "277.78",
                    "pressure": "0",
                    "trackdate": "21/10/2026 06:00:00"
                  }
                },
                {
                  "properties": { "Class": "Poly_Cones" },
                  "geometry": { "type": "Polygon", "coordinates": [[[79.0,-7.0],[80.0,-8.0],[79.0,-7.0]]] }
                }
              ]
            }
            """;
            return new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent(geo, Encoding.UTF8, "application/json"),
            };
        });

        var http = new HttpClient(handler) { BaseAddress = new Uri("https://www.gdacs.org/") };
        var proveedor = new GdacsCycloneProvider(http, NullLogger<GdacsCycloneProvider>.Instance);

        var res = await proveedor.GetRecientesAsync(Ahora, default);

        var c = Assert.Single(res);
        Assert.Equal("Bertrand", c.Nombre);
        Assert.Equal("RSMC", c.Agencia);
        Assert.Equal(232.2, c.Actual!.VientoKmh);
        Assert.Equal(936, c.Actual.PresionHpa);
        Assert.Single(c.Pronosticados);
        Assert.Equal(3, c.Cono.Count);
    }

    [Fact]
    public async Task Gdacs_lanza_si_falla_uno_de_varios_ciclones_para_no_cachear_parcial()
    {
        var handler = new StubHttpHandler(uri =>
        {
            if (uri.AbsolutePath == "/xml/rss.xml")
            {
                const string rss = """
                <rss version="2.0" xmlns:gdacs="http://www.gdacs.org">
                  <channel>
                    <item>
                      <gdacs:eventtype>TC</gdacs:eventtype>
                      <gdacs:eventid>1001353</gdacs:eventid>
                      <gdacs:eventname>BERTRAND-27</gdacs:eventname>
                      <gdacs:iscurrent>true</gdacs:iscurrent>
                    </item>
                    <item>
                      <gdacs:eventtype>TC</gdacs:eventtype>
                      <gdacs:eventid>1001355</gdacs:eventid>
                      <gdacs:eventname>KAANI-26</gdacs:eventname>
                      <gdacs:iscurrent>true</gdacs:iscurrent>
                    </item>
                  </channel>
                </rss>
                """;
                return new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new StringContent(rss, Encoding.UTF8, "application/xml"),
                };
            }
            if (uri.AbsolutePath == "/datareport/resources/TC/1001355/rss_1001355.xml")
            {
                const string evRss = """
                <rss version="2.0" xmlns:gdacs="http://www.gdacs.org">
                  <channel><item><gdacs:resources>
                    <gdacs:resource id="cyclone_timeline" url="https://webcritech.jrc.ec.europa.eu/ModellingOutput/GDACS/cycloneSurgeVM/1001355_JTWC/5/all_inpData.xml" type="xml" />
                  </gdacs:resources></item></channel>
                </rss>
                """;
                return new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new StringContent(evRss, Encoding.UTF8, "application/xml"),
                };
            }
            if (uri.AbsolutePath.Contains("/1001355_JTWC/"))
            {
                const string xml = """
                <rss version="2.0"><channel><item>
                  <advisory_datetime>20 Oct 2026 06:00</advisory_datetime>
                  <latitude>1.4</latitude>
                  <longitude>78.9</longitude>
                  <wind_speed>23.148</wind_speed>
                  <actual>True</actual>
                </item></channel></rss>
                """;
                return new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new StringContent(xml, Encoding.UTF8, "application/xml"),
                };
            }
            return new HttpResponseMessage(HttpStatusCode.GatewayTimeout);
        });

        var http = new HttpClient(handler) { BaseAddress = new Uri("https://www.gdacs.org/") };
        var proveedor = new GdacsCycloneProvider(http, NullLogger<GdacsCycloneProvider>.Instance);

        await Assert.ThrowsAsync<HttpRequestException>(() => proveedor.GetRecientesAsync(Ahora, default));
    }

    [Fact]
    public async Task Gdacs_descarta_ciclones_finalizados_con_iscurrent_false()
    {
        var handler = new StubHttpHandler(uri =>
        {
            if (uri.AbsolutePath == "/xml/rss.xml")
            {
                const string rss = """
                <rss version="2.0" xmlns:gdacs="http://www.gdacs.org">
                  <channel><item>
                    <gdacs:eventtype>TC</gdacs:eventtype>
                    <gdacs:eventid>1001353</gdacs:eventid>
                    <gdacs:eventname>BERTRAND-27</gdacs:eventname>
                    <gdacs:iscurrent>false</gdacs:iscurrent>
                    <gdacs:todate>Tue, 20 Oct 2026 06:00:00 GMT</gdacs:todate>
                  </item></channel>
                </rss>
                """;
                return new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new StringContent(rss, Encoding.UTF8, "application/xml"),
                };
            }
            return new HttpResponseMessage(HttpStatusCode.GatewayTimeout);
        });

        var http = new HttpClient(handler) { BaseAddress = new Uri("https://www.gdacs.org/") };
        var proveedor = new GdacsCycloneProvider(http, NullLogger<GdacsCycloneProvider>.Instance);

        var res = await proveedor.GetRecientesAsync(Ahora, default);

        Assert.Empty(res);
    }

    [Fact]
    public async Task Gdacs_prioriza_rss_tc_7d_antes_de_rss_global()
    {
        var handler = new StubHttpHandler(uri =>
        {
            if (uri.AbsolutePath == "/xml/rss_tc_7d.xml")
            {
                const string rss = """
                <?xml version="1.0" encoding="utf-8"?>
                <rss version="2.0" xmlns:gdacs="http://www.gdacs.org">
                  <channel><item>
                    <gdacs:eventtype>TC</gdacs:eventtype>
                    <gdacs:eventid>1001356</gdacs:eventid>
                    <gdacs:eventname>YANI-26</gdacs:eventname>
                    <gdacs:alertlevel>Green</gdacs:alertlevel>
                    <gdacs:iscurrent>true</gdacs:iscurrent>
                    <gdacs:todate>Tue, 20 Oct 2026 06:00:00 GMT</gdacs:todate>
                    <gdacs:resources>
                      <gdacs:resource id="event_rss" url="https://www.gdacs.org/datareport/resources/TC/1001356/rss_1001356.xml" type="rss" />
                    </gdacs:resources>
                  </item></channel>
                </rss>
                """;
                return new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new StringContent(rss, Encoding.UTF8, "application/xml"),
                };
            }
            if (uri.AbsolutePath == "/datareport/resources/TC/1001356/rss_1001356.xml")
            {
                const string evRss = """
                <rss version="2.0" xmlns:gdacs="http://www.gdacs.org">
                  <channel><item><gdacs:resources>
                    <gdacs:resource id="cyclone_timeline" url="https://webcritech.jrc.ec.europa.eu/ModellingOutput/GDACS/cycloneSurgeVM/1001356_RSMC/11/all_inpData.xml" type="xml" />
                  </gdacs:resources></item></channel>
                </rss>
                """;
                return new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new StringContent(evRss, Encoding.UTF8, "application/xml"),
                };
            }
            if (uri.AbsolutePath.EndsWith("/all_inpData.xml"))
            {
                const string xml = """
                <rss version="2.0"><channel><item>
                  <advisory_datetime>20 Oct 2026 06:00</advisory_datetime>
                  <latitude>-10.5</latitude>
                  <longitude>-165.7</longitude>
                  <wind_speed>40.0</wind_speed>
                  <actual>True</actual>
                </item></channel></rss>
                """;
                return new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new StringContent(xml, Encoding.UTF8, "application/xml"),
                };
            }
            return new HttpResponseMessage(HttpStatusCode.GatewayTimeout);
        });

        var http = new HttpClient(handler) { BaseAddress = new Uri("https://www.gdacs.org/") };
        var proveedor = new GdacsCycloneProvider(http, NullLogger<GdacsCycloneProvider>.Instance);

        var res = await proveedor.GetRecientesAsync(Ahora, default);

        var c = Assert.Single(res);
        Assert.Equal("Yani", c.Nombre);
        Assert.Contains(handler.Uris, u => u.AbsolutePath == "/xml/rss_tc_7d.xml");
        Assert.DoesNotContain(handler.Uris, u => u.AbsolutePath == "/xml/rss.xml");
    }

    [Fact]
    public async Task Gdacs_usa_respaldo_geojson_sin_esperar_30s_cuando_timeline_xml_cuelga()
    {
        var handler = new AsyncStubHttpHandler(async (uri, ct) =>
        {
            if (uri.AbsolutePath == "/xml/rss_tc_7d.xml")
            {
                const string rss = """
                <rss version="2.0" xmlns:gdacs="http://www.gdacs.org">
                  <channel><item>
                    <gdacs:eventtype>TC</gdacs:eventtype>
                    <gdacs:eventid>1001353</gdacs:eventid>
                    <gdacs:episodeid>56</gdacs:episodeid>
                    <gdacs:eventname>BERTRAND-27</gdacs:eventname>
                    <gdacs:alertlevel>Green</gdacs:alertlevel>
                    <gdacs:iscurrent>true</gdacs:iscurrent>
                    <gdacs:todate>Tue, 20 Oct 2026 06:00:00 GMT</gdacs:todate>
                  </item></channel>
                </rss>
                """;
                return new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new StringContent(rss, Encoding.UTF8, "application/xml"),
                };
            }
            if (uri.AbsolutePath == "/datareport/resources/TC/1001353/rss_1001353.xml")
            {
                const string evRss = """
                <rss version="2.0" xmlns:gdacs="http://www.gdacs.org">
                  <channel><item><gdacs:resources>
                    <gdacs:resource id="cyclone_timeline" url="https://webcritech.jrc.ec.europa.eu/ModellingOutput/GDACS/cycloneSurgeVM/1001353_RSMC/56/all_inpData.xml" type="xml" />
                    <gdacs:resource id="jsonEvent" url="https://www.gdacs.org/contentdata/resources/TC/1001353/geojson_1001353_56.geojson" type="geojson" />
                  </gdacs:resources></item></channel>
                </rss>
                """;
                return new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new StringContent(evRss, Encoding.UTF8, "application/xml"),
                };
            }
            if (uri.AbsolutePath.EndsWith("/all_inpData.xml"))
            {
                // Simula descarga lenta que excede el timeout del timeline cuando existe GeoJSON.
                await Task.Delay(TimeSpan.FromSeconds(10), ct);
            }
            const string geo = """
            {
              "features": [
                {
                  "properties": { "Class": "Point_Centroid", "todate": "20 Oct 2026 06:00:00" }
                },
                {
                  "properties": {
                    "Class": "Point_0",
                    "latitude": "-21.0",
                    "longitude": "67.5",
                    "windspeed": "110",
                    "trackdate": "20/10/2026 00:00:00"
                  }
                },
                {
                  "properties": { "Class": "Poly_Cones" },
                  "geometry": { "type": "Polygon", "coordinates": [[[67.0,-21.0],[68.0,-22.0],[67.0,-21.0]]] }
                }
              ]
            }
            """;
            return new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent(geo, Encoding.UTF8, "application/json"),
            };
        });

        var http = new HttpClient(handler) { BaseAddress = new Uri("https://www.gdacs.org/") };
        var proveedor = new GdacsCycloneProvider(
            http,
            NullLogger<GdacsCycloneProvider>.Instance,
            TimeSpan.FromMilliseconds(50));

        var res = await proveedor.GetRecientesAsync(Ahora, default);

        var c = Assert.Single(res);
        Assert.Equal("Bertrand", c.Nombre);
        Assert.NotNull(c.Actual);
    }

    [Fact]
    public void Ciclon_con_pronostico_futuro_sigue_activo_durante_horizonte_oficial()
    {
        var vigenteConPronostico = Ciclon("a", P(-48, 120), P(12, 130, pronostico: true));
        var pronosticoExpirado = Ciclon("b", P(-48, 120), P(-6, 130, pronostico: true));
        var muyViejo = Ciclon("c", P(-150, 120), P(12, 130, pronostico: true));

        Assert.True(vigenteConPronostico.EstaActivo(Ahora, ConsultarCiclones.Ventana));
        Assert.False(pronosticoExpirado.EstaActivo(Ahora, ConsultarCiclones.Ventana));
        Assert.False(muyViejo.EstaActivo(Ahora, ConsultarCiclones.Ventana));
    }

    private sealed class CountingCycloneProvider(Func<CancellationToken, Task<IReadOnlyList<CiclonTropical>>> fn)
        : ICycloneProvider
    {
        public int Llamadas { get; private set; }

        public Task<IReadOnlyList<CiclonTropical>> GetRecientesAsync(DateTimeOffset ahora, CancellationToken ct)
        {
            Llamadas++;
            return fn(ct);
        }
    }

    [Fact]
    public async Task CachedCycloneProvider_unifica_peticiones_simultaneas_para_no_saturar_gdacs()
    {
        var barrera = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var proveedor = new CountingCycloneProvider(async _ =>
        {
            await barrera.Task;
            return [Ciclon("1001353", P(-2, 120))];
        });
        using var cache = new Microsoft.Extensions.Caching.Memory.MemoryCache(
            new Microsoft.Extensions.Caching.Memory.MemoryCacheOptions());
        var cached = new CachedCycloneProvider(proveedor, cache);

        var t1 = cached.GetRecientesAsync(Ahora, CancellationToken.None);
        var t2 = cached.GetRecientesAsync(Ahora, CancellationToken.None);
        barrera.SetResult();
        var resultados = await Task.WhenAll(t1, t2);

        Assert.Equal(1, proveedor.Llamadas);
        Assert.Single(resultados[0]);
        Assert.Single(resultados[1]);
    }

    [Fact]
    public async Task Gdacs_usa_all_inpData_txt_rapido_si_all_inpData_xml_y_geojson_cuelgan()
    {
        var handler = new AsyncStubHttpHandler(async (uri, ct) =>
        {
            if (uri.AbsolutePath == "/xml/rss_tc_7d.xml")
            {
                const string rss = """
                <rss version="2.0" xmlns:gdacs="http://www.gdacs.org" xmlns:georss="http://www.georss.org/georss">
                  <channel><item>
                    <gdacs:eventtype>TC</gdacs:eventtype>
                    <gdacs:eventid>1001356</gdacs:eventid>
                    <gdacs:episodeid>11</gdacs:episodeid>
                    <gdacs:eventname>YANI-26</gdacs:eventname>
                    <gdacs:alertlevel>Green</gdacs:alertlevel>
                    <gdacs:iscurrent>true</gdacs:iscurrent>
                    <gdacs:todate>Tue, 20 Oct 2026 06:00:00 GMT</gdacs:todate>
                    <georss:point>-10.5 -165.7</georss:point>
                  </item></channel>
                </rss>
                """;
                return new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new StringContent(rss, Encoding.UTF8, "application/xml"),
                };
            }
            if (uri.AbsolutePath == "/datareport/resources/TC/1001356/rss_1001356.xml")
            {
                const string evRss = """
                <rss version="2.0" xmlns:gdacs="http://www.gdacs.org" xmlns:georss="http://www.georss.org/georss">
                  <channel><item>
                    <gdacs:fromdate>Thu, 15 Oct 2026 06:00:00 GMT</gdacs:fromdate>
                    <gdacs:todate>Tue, 20 Oct 2026 06:00:00 GMT</gdacs:todate>
                    <georss:point>-10.5 -165.7</georss:point>
                    <gdacs:resources>
                      <gdacs:resource id="cyclone_timeline" url="https://webcritech.jrc.ec.europa.eu/ModellingOutput/GDACS/cycloneSurgeVM/1001356_JTWC/11/all_inpData.xml" type="xml" />
                      <gdacs:resource id="cyclone_timeline_track" url="https://webcritech.jrc.ec.europa.eu/ModellingOutput/GDACS/cycloneSurgeVM/1001356_JTWC/11/all_inpData.txt" type="txt" />
                      <gdacs:resource id="jsonEvent" url="https://www.gdacs.org/contentdata/resources/TC/1001356/geojson_1001356_11.geojson" type="geojson" />
                    </gdacs:resources>
                  </item></channel>
                </rss>
                """;
                return new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new StringContent(evRss, Encoding.UTF8, "application/xml"),
                };
            }
            if (uri.AbsolutePath.EndsWith("/all_inpData.xml") || uri.AbsolutePath.EndsWith(".geojson"))
                await Task.Delay(TimeSpan.FromSeconds(10), ct);

            const string txt = "time\tlat\tlong\tvmax\tnotes\n"
                + "108\t-11.4\t-165.2\t28.0\t0\n"
                + "120\t-10.5\t-165.7\t40.0\t0\n"
                + "132\t-10.3\t-165.9\t20.0\t0\n";
            return new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent(txt, Encoding.UTF8, "text/plain"),
            };
        });

        var http = new HttpClient(handler) { BaseAddress = new Uri("https://www.gdacs.org/") };
        var proveedor = new GdacsCycloneProvider(
            http,
            NullLogger<GdacsCycloneProvider>.Instance,
            TimeSpan.FromMilliseconds(50));

        var res = await proveedor.GetRecientesAsync(Ahora, default);

        var c = Assert.Single(res);
        Assert.Equal("Yani", c.Nombre);
        Assert.Equal("JTWC", c.Agencia);
        Assert.Equal(144.0, c.Actual!.VientoKmh);
        Assert.Single(c.Pronosticados);
        Assert.Empty(c.Cono);
    }
}

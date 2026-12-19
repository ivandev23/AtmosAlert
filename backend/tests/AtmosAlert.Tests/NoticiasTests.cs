using System.Net;
using System.Text;
using AtmosAlert.Application.Ports;
using AtmosAlert.Application.UseCases;
using AtmosAlert.Domain.Entities;
using AtmosAlert.Domain.Services;
using AtmosAlert.Infrastructure.News;
using Microsoft.Extensions.Logging.Abstractions;

namespace AtmosAlert.Tests;

public class NoticiasTests
{
    [Fact]
    public async Task Completa_metadatos_solo_en_medios_permitidos_y_descarta_imagen_insegura()
    {
        var llamadas = 0;
        var http = new HttpClient(new StubNoticiasHttp(_ =>
        {
            llamadas++;
            return new HttpResponseMessage
            {
                Content = new StringContent("""
                    <meta content="/foto.jpg" property="og:image">
                    <meta property='og:description' content='Lluvia &amp; viento'>
                    """)
            };
        }));
        var servicio = new MetadatosNoticias(http, ["medio.es"]);
        var noticia = new NoticiaClima("1", "Temporal", "", "https://medio.es/nota", "Medio", "m",
            DateTimeOffset.UtcNow, "tormentas", "http://medio.es/insegura");
        var resultado = await servicio.CompletarAsync(noticia, default);
        Assert.Equal("https://medio.es/foto.jpg", resultado.ImagenUrl);
        Assert.Equal("Lluvia & viento", resultado.Descripcion);
        await servicio.CompletarAsync(noticia with { Enlace = "https://otro.es/" }, default);
        Assert.Equal(1, llamadas);
    }

    [Fact]
    public void Agrupa_titulos_similares_y_filtra_eventos_extremos()
    {
        var n = new NoticiaClima("1", "Temporal deja cuatro pueblos aislados en Paraguay", "",
            "https://medio.es/nota", "Medio", "m", DateTimeOffset.UtcNow, "tormentas");
        var lista = ClasificadorNoticiasClima.DeduplicarYOrdenar(
            [n, n with { Titulo = n.Titulo + " hoy", Enlace = "https://otro.es/nota" }]);
        Assert.Single(lista);
        Assert.Single(ClasificadorNoticiasClima.Filtrar([n, n with { Tema = "el_nino" }],
            "eventos_extremos", null, null));
    }

    [Fact]
    public async Task Seleccion_respeta_palabras_completas_lugar_y_vigencia()
    {
        var ahora = DateTimeOffset.UtcNow;
        var nota = new NoticiaClima("1", "Frío intenso en Paraguay", "", "https://ej.com/1", "Medio", "m", ahora, "general");
        var fuente = new FakeNoticiasProvider(() => new CatalogoNoticias(EstadoNoticias.Ok, [
            nota, nota with { Titulo = "El Niño en Chile" },
            nota with { Enlace = "https://ej.com/3", Titulo = "Feria en Paraguay",
                Descripcion = new string('b', 180) + " tras un temporal" },
            nota with { Titulo = "Temporal en Paraguay", PublicadaEn = ahora.AddDays(-15) },
            nota with { Titulo = "ENSO en Paraguay", Enlace = "https://ej.com/2", Descripcion = new string('a', 250) }
        ]));
        var opciones = new OpcionesNoticias { ElNino = ["ENSO", "El Niño"], Eventos = ["temporal"], Lugar = "Paraguay" };
        var recolector = new RecolectorNoticias([fuente], opciones, new MetadatosNoticias(new HttpClient(), []),
            new FakeTimeProvider(ahora), NullLogger<RecolectorNoticias>.Instance);
        var resultado = Assert.Single((await recolector.ObtenerCatalogoAsync(default)).Noticias);
        Assert.Equal("ENSO en Paraguay", resultado.Titulo);
        Assert.Equal(200, resultado.Descripcion.Length);
    }

    [Fact]
    public async Task GNews_solicita_espanol_y_mantiene_la_clave_fuera_de_la_url()
    {
        var http = new HttpClient(new StubNoticiasHttp(req =>
        {
            Assert.Contains("lang=es", req.RequestUri!.Query);
            Assert.DoesNotContain("prueba", req.RequestUri.Query);
            Assert.True(req.Headers.Contains("X-Api-Key"));
            return new HttpResponseMessage
            {
                Content = new StringContent("""
                    {"articles":[{"title":"Temporal","description":"<b>Lluvia</b>","url":"https://ej.com/",
                    "publishedAt":"2026-12-17T14:00:00Z","source":{"name":"Medio"}}]}
                    """, Encoding.UTF8, "application/json")
            };
        }));
        var proveedor = new GNewsProvider(http, "prueba", "temporal");
        Assert.Equal("Lluvia", Assert.Single((await proveedor.ObtenerCatalogoAsync(default)).Noticias).Descripcion);
    }

    [Fact]
    public async Task Omite_articulos_sin_resumen_si_el_medio_no_publica_metadatos()
    {
        var ahora = DateTimeOffset.UtcNow;
        var incompleta = new NoticiaClima("1", "Temporal en el sur", "", "https://medio.es/a",
            "Medio", "m", ahora, "tormentas");
        var completa = incompleta with
        {
            Id = "2", Titulo = "Temporal en el norte", Enlace = "https://medio.es/b", Descripcion = "Viento fuerte"
        };
        var fuente = new FakeNoticiasProvider(() => new CatalogoNoticias(EstadoNoticias.Ok, [incompleta, completa]));
        var http = new HttpClient(new StubNoticiasHttp(_ => new HttpResponseMessage(HttpStatusCode.NotFound)));
        var recolector = new RecolectorNoticias([fuente], new OpcionesNoticias { Eventos = ["temporal"] },
            new MetadatosNoticias(http, ["medio.es"]), new FakeTimeProvider(ahora), NullLogger<RecolectorNoticias>.Instance);

        var catalogo = await recolector.ObtenerCatalogoAsync(default);
        Assert.Equal(completa.Id, Assert.Single(catalogo.Noticias).Id);
    }

    [Fact]
    public void Reconoce_la_misma_url_con_parametros_reordenados_y_seguimiento()
    {
        var original = new NoticiaClima("1", "Temporal en Paraguay", "Viento fuerte",
            "https://medio.es/articulo?id=42&zona=sur", "Medio", "m", DateTimeOffset.UtcNow, "tormentas");
        var copia = original with
        {
            Titulo = "Daños en Asunción",
            Enlace = "https://medio.es/articulo/?zona=sur&utm_medium=rss&id=42#inicio"
        };
        var distinta = original with { Titulo = "Otra noticia", Enlace = "https://medio.es/articulo?id=43&zona=sur" };

        Assert.Equal(2, ClasificadorNoticiasClima.DeduplicarYOrdenar([original, copia, distinta]).Count);
    }

    private sealed class FakeTimeProvider(DateTimeOffset inicio) : TimeProvider
    {
        private DateTimeOffset _ahora = inicio;
        public override DateTimeOffset GetUtcNow() => _ahora;
        public void Avanzar(TimeSpan delta) => _ahora = _ahora.Add(delta);
    }

    private sealed class FakeNoticiasProvider(Func<CatalogoNoticias> fn) : INoticiasProvider
    {
        public int Llamadas { get; private set; }
        public Task<CatalogoNoticias> ObtenerCatalogoAsync(CancellationToken ct)
        {
            Llamadas++;
            return Task.FromResult(fn());
        }
    }

    private sealed class StubNoticiasHttp(Func<HttpRequestMessage, HttpResponseMessage> fn) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
            Task.FromResult(fn(request));
    }

    [Fact]
    public void Clasificador_asigna_temas_climaticos_y_mapea_eventos_nws()
    {
        Assert.Equal("el_nino", ClasificadorNoticiasClima.ClasificarTema("Alerta por impacto de El Niño en lluvias", ""));
        Assert.Equal("tormentas", ClasificadorNoticiasClima.ClasificarTema("Tormenta eléctrica severa azota el sur", ""));
        Assert.Equal("ciclones", ClasificadorNoticiasClima.ClasificarTema("Huracán categoría 3 avanza por el Atlántico", ""));
        Assert.Equal("calor", ClasificadorNoticiasClima.ClasificarTema("Ola de calor rompe récord térmico", ""));
        Assert.Equal("inundaciones", ClasificadorNoticiasClima.ClasificarTema("Desbordamiento e inundación en carreteras", ""));

        Assert.Equal("tormentas", ClasificadorNoticiasClima.TemaDesdeEventoAlerta("Tornado Warning", "tornado"));
        Assert.Equal("invierno", ClasificadorNoticiasClima.TemaDesdeEventoAlerta("Winter Storm Watch", "invierno"));
        Assert.Equal("inundaciones", ClasificadorNoticiasClima.TemaDesdeEventoAlerta("Flood Warning", "inundacion"));
        Assert.Equal("calor", ClasificadorNoticiasClima.TemaDesdeEventoAlerta("Heat Advisory", "calor"));
        Assert.Equal("ciclones", ClasificadorNoticiasClima.TemaDesdeEventoAlerta("Hurricane Warning", "ciclon"));
        Assert.Equal("viento", ClasificadorNoticiasClima.TemaDesdeEventoAlerta("Wind Advisory", "viento"));
        Assert.Equal("incendios", ClasificadorNoticiasClima.TemaDesdeEventoAlerta("Red Flag Warning", "incendio"));
    }

    [Fact]
    public void Clasificador_deduplica_entre_fuentes_y_ordena_por_fecha_descendente()
    {
        var t1 = new DateTimeOffset(2026, 12, 17, 10, 0, 0, TimeSpan.Zero);
        var t2 = new DateTimeOffset(2026, 12, 17, 14, 0, 0, TimeSpan.Zero);

        var entrada = new[]
        {
            new NoticiaClima("1", "Tormenta invernal paraliza autopistas - Medio A", "Desc 1", "https://ej.com/n1?utm_source=x", "Medio A", "a", t1, "invierno", null),
            new NoticiaClima("2", "Tormenta invernal paraliza autopistas - Medio B", "Desc 2", "https://ej.com/n1", "Medio B", "b", t1, "invierno", "https://img.ej/1.jpg"),
            new NoticiaClima("3", "Aviso por ola de calor", "Desc 3", "https://ej.com/n2", "Medio C", "c", t2, "calor", null),
        };

        var res = ClasificadorNoticiasClima.DeduplicarYOrdenar(entrada);

        Assert.Equal(2, res.Count);
        Assert.Equal("3", res[0].Id);
        Assert.Equal("https://img.ej/1.jpg", res[1].ImagenUrl);
    }

    [Fact]
    public void Clasificador_filtra_por_tema_fuente_y_prioriza_zona()
    {
        var baseFecha = new DateTimeOffset(2026, 12, 17, 12, 0, 0, TimeSpan.Zero);
        var catalogo = new[]
        {
            new NoticiaClima("1", "Tormenta en Texas", "Lluvias fuertes en Dallas", "https://ej.com/1", "EFEverde", "efe", baseFecha.AddHours(2), "tormentas"),
            new NoticiaClima("2", "Tormenta severa en Oregon", "Nieve y viento en Hood River", "https://ej.com/2", "NOAA NHC", "nhc", baseFecha, "tormentas"),
            new NoticiaClima("3", "Ola de calor en Oregon", "Temperaturas altas", "https://ej.com/3", "EFEverde", "efe", baseFecha.AddHours(3), "calor"),
        };

        var soloTormentas = ClasificadorNoticiasClima.Filtrar(catalogo, "tormentas", null, null);
        Assert.Equal(2, soloTormentas.Count);
        Assert.All(soloTormentas, n => Assert.Equal("tormentas", n.Tema));

        var porFuente = ClasificadorNoticiasClima.Filtrar(catalogo, null, "EFEverde", null);
        Assert.Equal(2, porFuente.Count);
        Assert.All(porFuente, n => Assert.Equal("EFEverde", n.Fuente));

        var conZona = ClasificadorNoticiasClima.Filtrar(catalogo, "tormentas", null, "Oregon");
        Assert.Equal("2", conZona[0].Id);
    }

    [Fact]
    public async Task CachedNoticiasProvider_sirve_desde_cache_y_devuelve_ultima_cache_valida_si_fallan_fuentes()
    {
        var reloj = new FakeTimeProvider(new DateTimeOffset(2026, 12, 17, 12, 0, 0, TimeSpan.Zero));
        var noticia = new NoticiaClima("1", "Tormenta en ruta", "Detalle", "https://ej.com/1", "EFEverde", "efe", reloj.GetUtcNow(), "tormentas");
        var fallar = false;

        var inner = new FakeNoticiasProvider(() =>
        {
            if (fallar) throw new HttpRequestException("RSS caído");
            return new CatalogoNoticias(EstadoNoticias.Ok, [noticia]);
        });

        var cached = new CachedNoticiasProvider(inner, reloj);

        Assert.Empty((await cached.ObtenerCatalogoAsync(default)).Noticias);
        Assert.Equal(0, inner.Llamadas);
        await cached.ActualizarAsync(default);
        var r1 = await cached.ObtenerCatalogoAsync(CancellationToken.None);
        var r2 = await cached.ObtenerCatalogoAsync(CancellationToken.None);

        Assert.Equal(EstadoNoticias.Ok, r1.Estado);
        Assert.Single(r1.Noticias);
        Assert.Equal(1, inner.Llamadas);
        Assert.Equal(r1.Noticias[0].Id, r2.Noticias[0].Id);

        reloj.Avanzar(TimeSpan.FromMinutes(15));
        fallar = true;

        await cached.ActualizarAsync(default);
        var respaldo = await cached.ObtenerCatalogoAsync(CancellationToken.None);
        Assert.Equal(2, inner.Llamadas);
        Assert.Equal(EstadoNoticias.CacheRespaldo, respaldo.Estado);
        Assert.Single(respaldo.Noticias);
        reloj.Avanzar(TimeSpan.FromDays(14));
        Assert.Empty((await cached.ObtenerCatalogoAsync(default)).Noticias);

        var sinCachePrevia = new ConsultarNoticias(
            new FakeNoticiasProvider(() => throw new HttpRequestException("Sin red")),
            NullLogger<ConsultarNoticias>.Instance);
        var vacio = await sinCachePrevia.EjecutarAsync(null, null, null, 1, 12, CancellationToken.None);
        Assert.Equal(EstadoNoticias.NoDisponible, vacio.Estado);
        Assert.Empty(vacio.Noticias);
    }

    [Fact]
    public async Task RssNoticiasProvider_parsea_varias_fuentes_y_tolera_fallo_parcial()
    {
        const string rssValido = """
        <?xml version="1.0" encoding="UTF-8"?>
        <rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/">
          <channel>
            <title>Feed Clima</title>
            <item>
              <title>Huracán alcanza categoría mayor en el Atlántico - Agencia X</title>
              <link>https://noticias.ejemplo/huracan-1</link>
              <pubDate>Thu, 17 Dec 2026 15:30:00 GMT</pubDate>
              <source url="https://agenciax.ejemplo">Agencia X</source>
              <description></description>
              <encoded><![CDATA[<p>Vientos intensos y marejada ciclónica.</p>]]></encoded>
              <media:thumbnail url="https://noticias.ejemplo/foto.jpg" />
            </item>
          </channel>
        </rss>
        """;

        var http = new HttpClient(new StubNoticiasHttp(req =>
        {
            if (req.RequestUri!.AbsoluteUri.Contains("ok.xml"))
            {
                return new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new StringContent(rssValido, Encoding.UTF8, "application/rss+xml"),
                };
            }
            return new HttpResponseMessage(HttpStatusCode.InternalServerError);
        }));

        var fuentes = new[]
        {
            new FuenteNoticiasConfig("ok", "Fuente OK", "https://clima.ejemplo/ok.xml"),
            new FuenteNoticiasConfig("bad", "Fuente Caída", "https://clima.ejemplo/bad.xml"),
        };

        var proveedor = new RssNoticiasProvider(http, fuentes, NullLogger<RssNoticiasProvider>.Instance);
        var catalogo = await proveedor.ObtenerCatalogoAsync(CancellationToken.None);

        Assert.Equal(EstadoNoticias.Ok, catalogo.Estado);
        var item = Assert.Single(catalogo.Noticias);
        Assert.Equal("Agencia X", item.Fuente);
        Assert.Equal("ciclones", item.Tema);
        Assert.Equal("https://noticias.ejemplo/foto.jpg", item.ImagenUrl);
        Assert.Equal("Vientos intensos y marejada ciclónica.", item.Descripcion);
    }
}

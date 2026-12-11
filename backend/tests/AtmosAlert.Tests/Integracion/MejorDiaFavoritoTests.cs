using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace AtmosAlert.Tests.Integracion;

[Collection("api")]
public class MejorDiaFavoritoTests(ApiFixture api)
{
    private const string RutaFavoritos = "/api/favoritos";

    private static object CuerpoConCorrer(
        double vientoMaximoKmh = 25,
        double temperaturaMinimaC = 8,
        double temperaturaMaximaC = 24,
        params string[] actividades) => new
    {
        nombre = "Parque",
        latitud = 4.65,
        longitud = -74.06,
        actividades = (actividades.Length == 0 ? ["correr"] : actividades).Select(a => new
        {
            actividad = a,
            lluviaMaximaPct = 30,
            vientoMaximoKmh,
            temperaturaMinimaC,
            temperaturaMaximaC,
            uvMaximo = 6,
        }),
    };

    private static async Task<JsonElement> Json(HttpResponseMessage r) => await r.Content.ReadFromJsonAsync<JsonElement>();

    [Fact]
    public async Task Sin_token_da_401()
    {
        var c = api.Anonimo();
        var r = await c.GetAsync($"{RutaFavoritos}/{Guid.NewGuid()}/mejor-dia?actividad=correr");
        Assert.Equal(HttpStatusCode.Unauthorized, r.StatusCode);
    }

    [Fact]
    public async Task Favorito_ajeno_da_404()
    {
        var dueno = await api.UsuarioNuevoAsync();
        var otro = await api.UsuarioNuevoAsync();
        var creado = await Json(await dueno.PostAsJsonAsync(RutaFavoritos, CuerpoConCorrer()));
        var id = creado.GetProperty("id").GetGuid();

        var rAjeno = await otro.GetAsync($"{RutaFavoritos}/{id}/mejor-dia?actividad=correr");
        var rInexistente = await otro.GetAsync($"{RutaFavoritos}/{Guid.NewGuid()}/mejor-dia?actividad=correr");

        Assert.Equal(HttpStatusCode.NotFound, rAjeno.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, rInexistente.StatusCode);
    }

    [Fact]
    public async Task Actividad_no_configurada_o_invalida_en_favorito_da_400()
    {
        var c = await api.UsuarioNuevoAsync();
        var creado = await Json(await c.PostAsJsonAsync(RutaFavoritos, CuerpoConCorrer()));
        var id = creado.GetProperty("id").GetGuid();

        var noConfigurada = await c.GetAsync($"{RutaFavoritos}/{id}/mejor-dia?actividad=picnic");
        Assert.Equal(HttpStatusCode.BadRequest, noConfigurada.StatusCode);
        var errNoConfig = await Json(noConfigurada);
        Assert.True(errNoConfig.GetProperty("errors").TryGetProperty("actividad", out _));

        var desconocida = await c.GetAsync($"{RutaFavoritos}/{id}/mejor-dia?actividad=surf");
        Assert.Equal(HttpStatusCode.BadRequest, desconocida.StatusCode);
        var errDesconocida = await Json(desconocida);
        Assert.True(errDesconocida.GetProperty("errors").TryGetProperty("actividad", out _));

        var unidadMala = await c.GetAsync($"{RutaFavoritos}/{id}/mejor-dia?actividad=correr&unidad=k");
        Assert.Equal(HttpStatusCode.BadRequest, unidadMala.StatusCode);
        var errUnidad = await Json(unidadMala);
        Assert.True(errUnidad.GetProperty("errors").TryGetProperty("unidad", out _));
    }

    [Fact]
    public async Task Usa_los_limites_guardados()
    {
        var c = await api.UsuarioNuevoAsync();
        // ClimaSimulado devuelve viento de 20 km/h todos los días.
        var creado = await Json(await c.PostAsJsonAsync(RutaFavoritos, CuerpoConCorrer(vientoMaximoKmh: 10)));
        var id = creado.GetProperty("id").GetGuid();

        var estricto = await c.GetAsync($"{RutaFavoritos}/{id}/mejor-dia?actividad=correr");
        Assert.Equal(HttpStatusCode.OK, estricto.StatusCode);
        var bodyEstricto = await Json(estricto);
        var diasEstricto = bodyEstricto.GetProperty("dias").EnumerateArray().ToList();
        Assert.NotEmpty(diasEstricto);
        Assert.All(diasEstricto, d => Assert.Equal("con_precaucion", d.GetProperty("recomendacion").GetString()));

        var editado = await c.PutAsJsonAsync($"{RutaFavoritos}/{id}", CuerpoConCorrer(vientoMaximoKmh: 30));
        Assert.Equal(HttpStatusCode.OK, editado.StatusCode);

        var holgado = await c.GetAsync($"{RutaFavoritos}/{id}/mejor-dia?actividad=correr");
        Assert.Equal(HttpStatusCode.OK, holgado.StatusCode);
        var bodyHolgado = await Json(holgado);
        var diasHolgado = bodyHolgado.GetProperty("dias").EnumerateArray().ToList();
        Assert.NotEmpty(diasHolgado);
        Assert.All(diasHolgado, d => Assert.Equal("conviene", d.GetProperty("recomendacion").GetString()));
    }

    [Fact]
    public async Task Unidad_f_devuelve_motivo_en_fahrenheit()
    {
        var c = await api.UsuarioNuevoAsync();
        // ClimaSimulado tiene mínima de 12 °C; con límite mínimo de 15 °C el motivo reporta temperatura.
        var creado = await Json(await c.PostAsJsonAsync(RutaFavoritos, CuerpoConCorrer(temperaturaMinimaC: 15)));
        var id = creado.GetProperty("id").GetGuid();

        var r = await c.GetAsync($"{RutaFavoritos}/{id}/mejor-dia?actividad=correr&unidad=f");
        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        var body = await Json(r);
        var primerMotivo = body.GetProperty("dias")[0].GetProperty("motivo").GetString() ?? "";
        Assert.Contains("°F", primerMotivo);
        Assert.DoesNotContain("°C", primerMotivo);
    }
}

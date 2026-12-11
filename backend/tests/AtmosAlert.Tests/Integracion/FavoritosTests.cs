using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;

namespace AtmosAlert.Tests.Integracion;

[Collection("api")]
public class FavoritosTests(ApiFixture api)
{
    private const string Ruta = "/api/favoritos";

    private static object Cuerpo(string nombre = "Parque", params string[] actividades) => new
    {
        nombre,
        latitud = 4.65,
        longitud = -74.06,
        actividades = (actividades.Length == 0 ? ["correr"] : actividades).Select(a => new
        {
            actividad = a,
            lluviaMaximaPct = 30,
            vientoMaximoKmh = 25,
            temperaturaMinimaC = 8,
            temperaturaMaximaC = 24,
            uvMaximo = 6,
        }),
    };

    private static async Task<JsonElement> Json(HttpResponseMessage r) => await r.Content.ReadFromJsonAsync<JsonElement>();

    [Fact]
    public async Task Sin_token_responde_401()
    {
        var c = api.Anonimo();
        var id = Guid.NewGuid();
        Assert.Equal(HttpStatusCode.Unauthorized, (await c.GetAsync(Ruta)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await c.PostAsJsonAsync(Ruta, Cuerpo())).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await c.GetAsync($"{Ruta}/{id}")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await c.PutAsJsonAsync($"{Ruta}/{id}", Cuerpo())).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await c.DeleteAsync($"{Ruta}/{id}")).StatusCode);
    }

    [Fact]
    public async Task Crear_ver_editar_y_borrar()
    {
        var c = await api.UsuarioNuevoAsync();

        var creado = await c.PostAsJsonAsync(Ruta, Cuerpo("Parque Simón", "correr", "picnic"));
        Assert.Equal(HttpStatusCode.Created, creado.StatusCode);
        var fav = await Json(creado);
        var id = fav.GetProperty("id").GetGuid();
        Assert.Equal("Parque Simón", fav.GetProperty("nombre").GetString());
        Assert.Equal(2, fav.GetProperty("actividades").GetArrayLength());

        var obtenido = await c.GetFromJsonAsync<JsonElement>($"{Ruta}/{id}");
        Assert.Equal(id, obtenido.GetProperty("id").GetGuid());

        var editado = await c.PutAsJsonAsync($"{Ruta}/{id}", Cuerpo("Parque Editado", "ciclismo"));
        Assert.Equal(HttpStatusCode.OK, editado.StatusCode);
        var trasEditar = await c.GetFromJsonAsync<JsonElement>($"{Ruta}/{id}");
        Assert.Equal("Parque Editado", trasEditar.GetProperty("nombre").GetString());
        var acts = trasEditar.GetProperty("actividades");
        Assert.Equal(1, acts.GetArrayLength());
        Assert.Equal("ciclismo", acts[0].GetProperty("actividad").GetString());

        Assert.Equal(HttpStatusCode.NoContent, (await c.DeleteAsync($"{Ruta}/{id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await c.GetAsync($"{Ruta}/{id}")).StatusCode);
    }

    [Fact]
    public async Task Favorito_ajeno_da_404_en_get_put_y_delete()
    {
        var dueno = await api.UsuarioNuevoAsync();
        var otro = await api.UsuarioNuevoAsync();
        var creado = await Json(await dueno.PostAsJsonAsync(Ruta, Cuerpo("Privado")));
        var id = creado.GetProperty("id").GetGuid();

        Assert.Equal(HttpStatusCode.NotFound, (await otro.GetAsync($"{Ruta}/{id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await otro.PutAsJsonAsync($"{Ruta}/{id}", Cuerpo("Hack"))).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await otro.DeleteAsync($"{Ruta}/{id}")).StatusCode);

        var sigue = await dueno.GetFromJsonAsync<JsonElement>($"{Ruta}/{id}");
        Assert.Equal("Privado", sigue.GetProperty("nombre").GetString());
    }

    [Fact]
    public async Task La_lista_solo_trae_los_propios()
    {
        var u1 = await api.UsuarioNuevoAsync();
        var u2 = await api.UsuarioNuevoAsync();
        await u1.PostAsJsonAsync(Ruta, Cuerpo("Mío"));
        await u2.PostAsJsonAsync(Ruta, Cuerpo("Tuyo"));

        var lista = await u1.GetFromJsonAsync<JsonElement>(Ruta);
        Assert.Equal(10, lista.GetProperty("maximo").GetInt32());
        var favs = lista.GetProperty("favoritos");
        Assert.Equal(1, favs.GetArrayLength());
        Assert.Equal("Mío", favs[0].GetProperty("nombre").GetString());
    }

    [Fact]
    public async Task El_undecimo_da_409_y_tras_borrar_uno_permite_crear_otro()
    {
        var c = await api.UsuarioNuevoAsync();
        Guid primero = default;
        for (var i = 0; i < 10; i++)
        {
            var r = await c.PostAsJsonAsync(Ruta, Cuerpo($"Lugar {i}"));
            Assert.Equal(HttpStatusCode.Created, r.StatusCode);
            if (i == 0) primero = (await Json(r)).GetProperty("id").GetGuid();
        }

        var undecimo = await c.PostAsJsonAsync(Ruta, Cuerpo("Lugar 11"));
        Assert.Equal(HttpStatusCode.Conflict, undecimo.StatusCode);
        Assert.Contains("Llegaste al máximo de 10 lugares favoritos.",
            (await Json(undecimo)).GetProperty("detail").GetString());

        Assert.Equal(HttpStatusCode.NoContent, (await c.DeleteAsync($"{Ruta}/{primero}")).StatusCode);
        Assert.Equal(HttpStatusCode.Created, (await c.PostAsJsonAsync(Ruta, Cuerpo("Reemplazo"))).StatusCode);
    }

    [Fact]
    public async Task Altas_simultaneas_no_superan_el_maximo()
    {
        var c = await api.UsuarioNuevoAsync();
        for (var i = 0; i < 9; i++)
            (await c.PostAsJsonAsync(Ruta, Cuerpo($"Base {i}"))).EnsureSuccessStatusCode();

        var tareas = Enumerable.Range(0, 5)
            .Select(i => c.PostAsJsonAsync(Ruta, Cuerpo($"Paralelo {i}")));
        var respuestas = await Task.WhenAll(tareas);

        Assert.Equal(1, respuestas.Count(r => r.StatusCode == HttpStatusCode.Created));
        Assert.Equal(4, respuestas.Count(r => r.StatusCode == HttpStatusCode.Conflict));
    }

    [Fact]
    public async Task Cuenta_borrada_con_token_valido_da_401()
    {
        var email = ApiFixture.EmailNuevo();
        var c = await api.UsuarioNuevoAsync(email);
        await api.ConBaseAsync(async db =>
        {
            var u = await db.Usuarios.FirstAsync(x => x.Email == email);
            db.Usuarios.Remove(u);
            await db.SaveChangesAsync();
            return true;
        });

        var r = await c.PostAsJsonAsync(Ruta, Cuerpo("Sin usuario"));
        Assert.Equal(HttpStatusCode.Unauthorized, r.StatusCode);
    }
}

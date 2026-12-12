using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace AtmosAlert.Tests.Integracion;

[Collection("api")]
public class PerfilTests(ApiFixture api)
{
    private const string Ruta = "/api/perfil";

    private static async Task<JsonElement> Json(HttpResponseMessage r) => await r.Content.ReadFromJsonAsync<JsonElement>();

    private static async Task AssertErrorEn(HttpResponseMessage r, string campo)
    {
        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        Assert.True((await Json(r)).GetProperty("errors").TryGetProperty(campo, out _), $"falta el error de {campo}");
    }

    private Task<HttpResponseMessage> Login(string email) =>
        api.Anonimo().PostAsJsonAsync("/api/auth/login", new { email, password = ApiFixture.Password });

    [Fact]
    public async Task Sin_token_responde_401()
    {
        var c = api.Anonimo();
        Assert.Equal(HttpStatusCode.Unauthorized, (await c.GetAsync(Ruta)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await c.PutAsJsonAsync(Ruta, new { email = "a@b.co" })).StatusCode);
    }

    [Fact]
    public async Task Perfil_inicial_sin_nombre_ni_foto_y_en_celsius()
    {
        var email = ApiFixture.EmailNuevo();
        var p = await (await api.UsuarioNuevoAsync(email)).GetFromJsonAsync<JsonElement>(Ruta);
        Assert.Equal(email, p.GetProperty("email").GetString());
        Assert.Equal("C", p.GetProperty("unidadTemperatura").GetString());
        Assert.Equal(JsonValueKind.Null, p.GetProperty("nombre").ValueKind);
        Assert.Equal(JsonValueKind.Null, p.GetProperty("fotoVersion").ValueKind);
    }

    [Fact]
    public async Task Guardar_nombre_y_unidad_persiste()
    {
        var email = ApiFixture.EmailNuevo();
        var c = await api.UsuarioNuevoAsync(email);
        (await c.PutAsJsonAsync(Ruta, new { nombre = "  Ana ", email, unidadTemperatura = "F" })).EnsureSuccessStatusCode();

        var p = await c.GetFromJsonAsync<JsonElement>(Ruta);
        Assert.Equal("Ana", p.GetProperty("nombre").GetString());
        Assert.Equal("F", p.GetProperty("unidadTemperatura").GetString());
    }

    [Fact]
    public async Task Nombre_vacio_se_guarda_como_nulo()
    {
        var email = ApiFixture.EmailNuevo();
        var c = await api.UsuarioNuevoAsync(email);
        var r = await c.PutAsJsonAsync(Ruta, new { nombre = "   ", email, unidadTemperatura = "C" });
        Assert.Equal(JsonValueKind.Null, (await Json(r)).GetProperty("nombre").ValueKind);
    }

    [Fact]
    public async Task Datos_invalidos_dan_400_en_su_campo()
    {
        var email = ApiFixture.EmailNuevo();
        var c = await api.UsuarioNuevoAsync(email);
        await AssertErrorEn(await c.PutAsJsonAsync(Ruta, new { nombre = new string('a', 61), email, unidadTemperatura = "C" }), "nombre");
        await AssertErrorEn(await c.PutAsJsonAsync(Ruta, new { email, unidadTemperatura = "K" }), "unidadTemperatura");
        await AssertErrorEn(await c.PutAsJsonAsync(Ruta, new { email, unidadTemperatura = "1" }), "unidadTemperatura");
        await AssertErrorEn(await c.PutAsJsonAsync(Ruta, new { email = "no-es-correo", unidadTemperatura = "C" }), "email");
    }

    [Theory]
    [InlineData(null)]
    [InlineData("incorrecta")]
    public async Task Cambiar_correo_sin_la_password_correcta_da_400_y_no_cambia_nada(string? passwordActual)
    {
        var email = ApiFixture.EmailNuevo();
        var c = await api.UsuarioNuevoAsync(email);
        var r = await c.PutAsJsonAsync(Ruta, new { nombre = "Ana", email = ApiFixture.EmailNuevo(), unidadTemperatura = "C", passwordActual });
        await AssertErrorEn(r, "passwordActual");

        var p = await c.GetFromJsonAsync<JsonElement>(Ruta);
        Assert.Equal(email, p.GetProperty("email").GetString());
        Assert.Equal(JsonValueKind.Null, p.GetProperty("nombre").ValueKind);
    }

    [Fact]
    public async Task Cambiar_correo_permite_entrar_con_el_nuevo_y_no_con_el_anterior()
    {
        var (viejo, nuevo) = (ApiFixture.EmailNuevo(), ApiFixture.EmailNuevo());
        var c = await api.UsuarioNuevoAsync(viejo);
        (await c.PutAsJsonAsync(Ruta, new { email = nuevo, unidadTemperatura = "C", passwordActual = ApiFixture.Password })).EnsureSuccessStatusCode();

        Assert.Equal(HttpStatusCode.OK, (await Login(nuevo)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await Login(viejo)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await c.GetAsync(Ruta)).StatusCode); // el token sigue valiendo
    }

    [Fact]
    public async Task Correo_de_otra_cuenta_da_409()
    {
        var ocupado = ApiFixture.EmailNuevo();
        await api.UsuarioNuevoAsync(ocupado);
        var c = await api.UsuarioNuevoAsync();
        var r = await c.PutAsJsonAsync(Ruta, new { email = ocupado, unidadTemperatura = "C", passwordActual = ApiFixture.Password });
        Assert.Equal(HttpStatusCode.Conflict, r.StatusCode);
    }

    [Fact]
    public async Task Mismo_correo_en_mayusculas_y_con_espacios_no_pide_password()
    {
        var email = ApiFixture.EmailNuevo();
        var c = await api.UsuarioNuevoAsync(email);
        var r = await c.PutAsJsonAsync(Ruta, new { email = $" {email.ToUpperInvariant()} ", unidadTemperatura = "C" });
        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        Assert.Equal(email, (await Json(r)).GetProperty("email").GetString());
    }
}

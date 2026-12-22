using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;

namespace AtmosAlert.Tests.Integracion;

[Collection("api")]
public class RecuperacionTests(ApiFixture api)
{
    private const string RutaOlvide = "/api/auth/forgot-password";
    private const string RutaRestablecer = "/api/auth/reset-password";

    [Fact]
    public async Task Olvide_contrasena_devuelve_el_mismo_200_para_correo_registrado_e_inexistente()
    {
        var registrado = ApiFixture.EmailNuevo();
        await api.UsuarioNuevoAsync(registrado);
        var cliente = api.Anonimo();

        var rExistente = await cliente.PostAsJsonAsync(RutaOlvide, new { email = registrado });
        var rInexistente = await cliente.PostAsJsonAsync(RutaOlvide, new { email = ApiFixture.EmailNuevo() });

        Assert.Equal(HttpStatusCode.OK, rExistente.StatusCode);
        Assert.Equal(HttpStatusCode.OK, rInexistente.StatusCode);

        var bodyExistente = await rExistente.Content.ReadFromJsonAsync<JsonElement>();
        var bodyInexistente = await rInexistente.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(
            bodyExistente.GetProperty("mensaje").GetString(),
            bodyInexistente.GetProperty("mensaje").GetString());
    }

    [Fact]
    public async Task Flujo_completo_restablece_clave_guarda_hash_e_invalida_tokens_y_sesiones_previas()
    {
        var email = ApiFixture.EmailNuevo();
        var clienteAutenticado = await api.UsuarioNuevoAsync(email);
        var anonimo = api.Anonimo();

        // Sesión activa antes del restablecimiento funciona
        Assert.Equal(HttpStatusCode.OK, (await clienteAutenticado.GetAsync("/api/auth/yo")).StatusCode);

        var solicitud = await anonimo.PostAsJsonAsync(RutaOlvide, new { email });
        Assert.Equal(HttpStatusCode.OK, solicitud.StatusCode);

        var envio = api.Correo.Enviados.LastOrDefault(e => e.Email == email);
        Assert.False(string.IsNullOrEmpty(envio.Codigo));

        // En base de datos solo se guarda el hash, nunca el código plano
        var hashEnBd = await api.ConBaseAsync(db =>
            db.TokensRecuperacion
                .Where(t => t.UsadoEn == null)
                .Join(db.Usuarios.Where(u => u.Email == email), t => t.UsuarioId, u => u.Id, (t, _) => t.TokenHash)
                .SingleAsync());
        Assert.NotEqual(envio.Codigo, hashEnBd);
        Assert.DoesNotContain(envio.Codigo, hashEnBd);

        const string nuevaPassword = "clave-nueva-muy-segura-99";
        var reset = await anonimo.PostAsJsonAsync(RutaRestablecer, new
        {
            email,
            token = envio.Codigo,
            nuevaPassword,
        });
        Assert.Equal(HttpStatusCode.OK, reset.StatusCode);

        // No permite reusar el mismo código
        var reuso = await anonimo.PostAsJsonAsync(RutaRestablecer, new
        {
            email,
            token = envio.Codigo,
            nuevaPassword = "otra-clave-segura-88",
        });
        Assert.Equal(HttpStatusCode.BadRequest, reuso.StatusCode);

        // La clave vieja deja de entrar, la nueva entra y la sesión JWT previa queda invalidada (401)
        var loginViejo = await anonimo.PostAsJsonAsync("/api/auth/login", new { email, password = ApiFixture.Password });
        Assert.Equal(HttpStatusCode.Unauthorized, loginViejo.StatusCode);

        var loginNuevo = await anonimo.PostAsJsonAsync("/api/auth/login", new { email, password = nuevaPassword });
        Assert.Equal(HttpStatusCode.OK, loginNuevo.StatusCode);

        Assert.Equal(HttpStatusCode.Unauthorized, (await clienteAutenticado.GetAsync("/api/auth/yo")).StatusCode);

        var sesionNueva = await loginNuevo.Content.ReadFromJsonAsync<JsonElement>();
        var nuevoJwt = sesionNueva.GetProperty("token").GetString();
        var clienteNuevo = api.Anonimo();
        clienteNuevo.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", nuevoJwt);
        Assert.Equal(HttpStatusCode.OK, (await clienteNuevo.GetAsync("/api/auth/yo")).StatusCode);
    }

    [Fact]
    public async Task Token_expirado_y_validaciones_de_campos_devuelven_400_con_ProblemDetails()
    {
        var email = ApiFixture.EmailNuevo();
        await api.UsuarioNuevoAsync(email);
        var cliente = api.Anonimo();

        var emailInvalido = await cliente.PostAsJsonAsync(RutaOlvide, new { email = "mal-correo" });
        Assert.Equal(HttpStatusCode.BadRequest, emailInvalido.StatusCode);
        Assert.True((await emailInvalido.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("errors").TryGetProperty("email", out _));

        await cliente.PostAsJsonAsync(RutaOlvide, new { email });
        var envio = api.Correo.Enviados.Last(e => e.Email == email);

        // Contraseña débil -> 400 ValidationProblemDetails en nuevaPassword
        var claveDebil = await cliente.PostAsJsonAsync(RutaRestablecer, new
        {
            email,
            token = envio.Codigo,
            nuevaPassword = "123",
        });
        Assert.Equal(HttpStatusCode.BadRequest, claveDebil.StatusCode);
        Assert.True((await claveDebil.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("errors").TryGetProperty("nuevaPassword", out _));

        // Caduca tras 15 minutos -> 400 ProblemDetails
        api.Reloj.Avanzar(TimeSpan.FromMinutes(16));
        try
        {
            var expirado = await cliente.PostAsJsonAsync(RutaRestablecer, new
            {
                email,
                token = envio.Codigo,
                nuevaPassword = "clave-nueva-muy-segura-99",
            });
            Assert.Equal(HttpStatusCode.BadRequest, expirado.StatusCode);
            var problema = await expirado.Content.ReadFromJsonAsync<JsonElement>();
            Assert.True(problema.TryGetProperty("title", out _));
        }
        finally
        {
            api.Reloj.Restaurar();
        }
    }

    [Fact]
    public async Task Superar_limite_por_correo_devuelve_429_TooManyRequests()
    {
        var email = ApiFixture.EmailNuevo();
        await api.UsuarioNuevoAsync(email);
        var cliente = api.Anonimo();

        for (var i = 0; i < 3; i++)
        {
            var ok = await cliente.PostAsJsonAsync(RutaOlvide, new { email });
            Assert.Equal(HttpStatusCode.OK, ok.StatusCode);
        }

        var bloqueado = await cliente.PostAsJsonAsync(RutaOlvide, new { email });
        Assert.Equal(HttpStatusCode.TooManyRequests, bloqueado.StatusCode);
        Assert.True(bloqueado.Headers.RetryAfter is not null);
        var problema = await bloqueado.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(429, problema.GetProperty("status").GetInt32());
    }
}

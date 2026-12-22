using AtmosAlert.Application.Ports;
using AtmosAlert.Application.UseCases;
using AtmosAlert.Domain.Entities;
using AtmosAlert.Infrastructure.Security;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace AtmosAlert.Tests;

public class AuthTests
{
    private static readonly DateTimeOffset Ahora = new(2026, 12, 9, 12, 0, 0, TimeSpan.Zero);
    private const string Clave = "clave-de-pruebas-con-mas-de-32-caracteres!!";

    private sealed class FakeClock : TimeProvider { public override DateTimeOffset GetUtcNow() => Ahora; }

    private sealed class FakeUsuarios : IUsuarioRepository
    {
        public List<Usuario> Guardados { get; } = [];

        public Task<Usuario?> ObtenerPorEmailAsync(string email, CancellationToken ct) =>
            Task.FromResult(Guardados.FirstOrDefault(u => u.Email == email));

        public Task<Usuario?> ObtenerPorIdAsync(Guid id, CancellationToken ct) =>
            Task.FromResult(Guardados.FirstOrDefault(u => u.Id == id));

        public Task<int?> ObtenerVersionSesionAsync(Guid id, CancellationToken ct) =>
            Task.FromResult(Guardados.FirstOrDefault(u => u.Id == id)?.VersionSesion);

        public Task<bool> ActualizarAsync(Usuario usuario, CancellationToken ct) => Task.FromResult(true);

        public Task<bool> AgregarAsync(Usuario usuario, CancellationToken ct)
        {
            if (Guardados.Any(u => u.Email == usuario.Email)) return Task.FromResult(false);
            Guardados.Add(usuario);
            return Task.FromResult(true);
        }
    }

    private sealed class FakeTokens : ITokenService
    {
        public TokenEmitido Generar(Usuario usuario) => new($"token-de-{usuario.Id}", Ahora.AddHours(1));
    }

    private static readonly IPasswordHasher Hasher = new IdentityPasswordHasher();

    private static (RegistrarUsuario registrar, IniciarSesion login, FakeUsuarios repo) Crear()
    {
        var repo = new FakeUsuarios();
        return (new RegistrarUsuario(repo, Hasher, new FakeClock()),
                new IniciarSesion(repo, Hasher, new FakeTokens()), repo);
    }

    [Fact]
    public async Task Registro_exitoso_guarda_el_usuario_con_email_en_minusculas()
    {
        var (registrar, _, repo) = Crear();

        var r = await registrar.EjecutarAsync("  Ana@Correo.COM ", "clave-segura-1", default);

        Assert.Equal(EstadoRegistro.Creado, r.Estado);
        Assert.Equal("ana@correo.com", r.Usuario!.Email);
        var guardado = Assert.Single(repo.Guardados);
        Assert.Equal("ana@correo.com", guardado.Email);
        Assert.Equal(Ahora, guardado.CreadoEn);
    }

    [Fact]
    public async Task Registro_con_email_duplicado_se_rechaza_aunque_cambie_la_capitalizacion()
    {
        var (registrar, _, repo) = Crear();
        await registrar.EjecutarAsync("ana@correo.com", "clave-segura-1", default);

        var r = await registrar.EjecutarAsync("ANA@correo.com", "otra-clave-123", default);

        Assert.Equal(EstadoRegistro.EmailDuplicado, r.Estado);
        Assert.Single(repo.Guardados);
    }

    [Theory]
    [InlineData("no-es-un-correo", "clave-segura-1", "email")]
    [InlineData("ana@correo", "clave-segura-1", "email")]
    [InlineData("ana@correo.com", "corta", "password")]
    [InlineData("ana@correo.com", null, "password")]
    [InlineData(null, null, "email")]
    public async Task Registro_invalido_devuelve_errores_y_no_guarda(string? email, string? password, string campo)
    {
        var (registrar, _, repo) = Crear();

        var r = await registrar.EjecutarAsync(email, password, default);

        Assert.Equal(EstadoRegistro.Invalido, r.Estado);
        Assert.True(r.Errores!.ContainsKey(campo));
        Assert.Empty(repo.Guardados);
    }

    [Fact]
    public async Task Login_correcto_devuelve_token_y_usuario()
    {
        var (registrar, login, _) = Crear();
        await registrar.EjecutarAsync("ana@correo.com", "clave-segura-1", default);

        var sesion = await login.EjecutarAsync("Ana@Correo.com", "clave-segura-1", default);

        Assert.NotNull(sesion);
        Assert.StartsWith("token-de-", sesion.Token);
        Assert.Equal("ana@correo.com", sesion.Usuario.Email);
    }

    [Fact]
    public async Task Login_incorrecto_da_el_mismo_resultado_con_clave_mala_o_email_inexistente()
    {
        var (registrar, login, _) = Crear();
        await registrar.EjecutarAsync("ana@correo.com", "clave-segura-1", default);

        var claveMala = await login.EjecutarAsync("ana@correo.com", "clave-equivocada", default);
        var noExiste = await login.EjecutarAsync("nadie@correo.com", "clave-segura-1", default);

        Assert.Null(claveMala);
        Assert.Null(noExiste);
    }

    [Fact]
    public async Task El_hash_guardado_es_distinto_de_la_contrasena_y_se_puede_verificar()
    {
        var (registrar, _, repo) = Crear();
        const string clave = "clave-segura-1";

        await registrar.EjecutarAsync("ana@correo.com", clave, default);

        var hash = repo.Guardados[0].PasswordHash;
        Assert.NotEqual(clave, hash);
        Assert.DoesNotContain(clave, hash);
        Assert.True(Hasher.Verificar(hash, clave));
        Assert.False(Hasher.Verificar(hash, "otra-clave"));
    }

    [Fact]
    public void Dos_hashes_de_la_misma_contrasena_son_distintos_por_la_sal()
    {
        Assert.NotEqual(Hasher.Hash("clave-segura-1"), Hasher.Hash("clave-segura-1"));
    }

    [Fact]
    public async Task Token_jwt_generado_es_valido_lleva_el_id_y_caduca_en_el_tiempo_configurado()
    {
        var opciones = new JwtOptions { Key = Clave, ExpiraMinutos = 60 };
        var servicio = new JwtTokenService(Options.Create(opciones), TimeProvider.System);
        var usuario = Usuario.Crear("ana@correo.com", "hash", DateTimeOffset.UtcNow);

        var emitido = servicio.Generar(usuario);

        var resultado = await new JsonWebTokenHandler().ValidateTokenAsync(emitido.Token, new TokenValidationParameters
        {
            ValidIssuer = opciones.Issuer,
            ValidAudience = opciones.Audience,
            IssuerSigningKey = new SymmetricSecurityKey(System.Text.Encoding.UTF8.GetBytes(Clave)),
            ClockSkew = TimeSpan.Zero,
        });

        Assert.True(resultado.IsValid);
        Assert.Equal(usuario.Id.ToString(), resultado.ClaimsIdentity.FindFirst(JwtRegisteredClaimNames.Sub)?.Value);
        Assert.Equal("0", resultado.ClaimsIdentity.FindFirst("ver")?.Value);
        Assert.InRange(emitido.ExpiraEn - DateTimeOffset.UtcNow, TimeSpan.FromMinutes(59), TimeSpan.FromMinutes(60));
    }

    [Fact]
    public async Task Obtener_usuario_actual_devuelve_null_si_la_cuenta_ya_no_existe()
    {
        var (registrar, _, repo) = Crear();
        var creado = await registrar.EjecutarAsync("ana@correo.com", "clave-segura-1", default);
        var caso = new ObtenerUsuarioActual(repo);

        Assert.NotNull(await caso.EjecutarAsync(creado.Usuario!.Id, default));
        Assert.Null(await caso.EjecutarAsync(Guid.NewGuid(), default));
    }
}

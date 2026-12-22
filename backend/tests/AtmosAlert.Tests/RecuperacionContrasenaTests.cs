using AtmosAlert.Application.Ports;
using AtmosAlert.Application.UseCases;
using AtmosAlert.Domain.Entities;
using AtmosAlert.Infrastructure.Security;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;

namespace AtmosAlert.Tests;

public class RecuperacionContrasenaTests
{
    private sealed class RelojControlable(DateTimeOffset inicio) : TimeProvider
    {
        public DateTimeOffset Actual { get; set; } = inicio;
        public override DateTimeOffset GetUtcNow() => Actual;
    }

    private sealed class FakeUsuarios : IUsuarioRepository
    {
        public List<Usuario> Lista { get; } = [];

        public Task<Usuario?> ObtenerPorEmailAsync(string emailNormalizado, CancellationToken ct) =>
            Task.FromResult(Lista.FirstOrDefault(u => u.Email == emailNormalizado));

        public Task<Usuario?> ObtenerPorIdAsync(Guid id, CancellationToken ct) =>
            Task.FromResult(Lista.FirstOrDefault(u => u.Id == id));

        public Task<int?> ObtenerVersionSesionAsync(Guid id, CancellationToken ct) =>
            Task.FromResult(Lista.FirstOrDefault(u => u.Id == id)?.VersionSesion);

        public Task<bool> AgregarAsync(Usuario usuario, CancellationToken ct)
        {
            Lista.Add(usuario);
            return Task.FromResult(true);
        }

        public Task<bool> ActualizarAsync(Usuario usuario, CancellationToken ct) => Task.FromResult(true);
    }

    private sealed class FakeTokensRecuperacion(FakeUsuarios usuarios) : ITokenRecuperacionRepository
    {
        public List<TokenRecuperacion> Tokens { get; } = [];

        public Task<TokenRecuperacion?> ObtenerActivoPorUsuarioAsync(Guid usuarioId, CancellationToken ct) =>
            Task.FromResult(
                Tokens
                    .Where(t => t.UsuarioId == usuarioId && t.UsadoEn is null)
                    .OrderByDescending(t => t.CreadoEn)
                    .FirstOrDefault());

        public Task ReemplazarActivoAsync(TokenRecuperacion nuevoToken, CancellationToken ct)
        {
            foreach (var previo in Tokens.Where(t => t.UsuarioId == nuevoToken.UsuarioId && t.UsadoEn is null))
                previo.UsadoEn = nuevoToken.CreadoEn;
            Tokens.Add(nuevoToken);
            return Task.CompletedTask;
        }

        public Task RegistrarIntentoFallidoAsync(Guid tokenId, DateTimeOffset ahora, CancellationToken ct)
        {
            var t = Tokens.FirstOrDefault(x => x.Id == tokenId);
            t?.RegistrarIntentoFallido(ahora);
            return Task.CompletedTask;
        }

        public Task<bool> ConsumirYActualizarPasswordAsync(
            Guid usuarioId,
            Guid tokenId,
            string nuevoPasswordHash,
            DateTimeOffset ahora,
            CancellationToken ct)
        {
            var t = Tokens.FirstOrDefault(x => x.Id == tokenId && x.UsuarioId == usuarioId);
            var u = usuarios.Lista.FirstOrDefault(x => x.Id == usuarioId);
            if (t is null || u is null || !t.EstaActivo(ahora)) return Task.FromResult(false);

            foreach (var previo in Tokens.Where(x => x.UsuarioId == usuarioId && x.UsadoEn is null))
                previo.UsadoEn = ahora;
            t.MarcarUsado(ahora);
            u.PasswordHash = nuevoPasswordHash;
            u.VersionSesion += 1;
            return Task.FromResult(true);
        }
    }

    private sealed class FakeCorreo : IServicioCorreo
    {
        public List<(string Email, string Codigo, TimeSpan Vigencia)> Enviados { get; } = [];

        public Task EnviarCodigoRecuperacionAsync(string emailDestino, string codigo, TimeSpan vigencia, CancellationToken ct)
        {
            Enviados.Add((emailDestino, codigo, vigencia));
            return Task.CompletedTask;
        }
    }

    private sealed class FakeLimitador : ILimitadorRecuperacion
    {
        public ResultadoLimite SiguienteSolicitud { get; set; } = new(true);
        public ResultadoLimite SiguienteRestablecimiento { get; set; } = new(true);

        public ResultadoLimite VerificarSolicitud(string? emailNormalizado, string? ip) => SiguienteSolicitud;
        public ResultadoLimite VerificarIntentoRestablecimiento(string? emailNormalizado, string? ip) => SiguienteRestablecimiento;
    }

    private sealed class FakeHasher : IPasswordHasher
    {
        public string Hash(string password) => $"hash:{password}";
        public bool Verificar(string hashGuardado, string password) => hashGuardado == $"hash:{password}";
    }

    private static (
        SolicitarRecuperacionContrasena solicitar,
        RestablecerContrasena restablecer,
        FakeUsuarios usuarios,
        FakeTokensRecuperacion tokens,
        FakeCorreo correo,
        FakeLimitador limitador,
        RelojControlable reloj) Crear()
    {
        var reloj = new RelojControlable(new DateTimeOffset(2026, 12, 22, 12, 0, 0, TimeSpan.Zero));
        var usuarios = new FakeUsuarios();
        var tokens = new FakeTokensRecuperacion(usuarios);
        var correo = new FakeCorreo();
        var limitador = new FakeLimitador();
        var hasher = new FakeHasher();
        var solicitar = new SolicitarRecuperacionContrasena(usuarios, tokens, correo, limitador, reloj);
        var restablecer = new RestablecerContrasena(usuarios, tokens, hasher, limitador, reloj);
        return (solicitar, restablecer, usuarios, tokens, correo, limitador, reloj);
    }

    [Fact]
    public async Task Solicitar_para_correo_inexistente_responde_enviado_y_no_manda_correo()
    {
        var (solicitar, _, _, tokens, correo, _, _) = Crear();

        var r = await solicitar.EjecutarAsync("noexiste@correo.com", "127.0.0.1", default);

        Assert.Equal(EstadoSolicitudRecuperacion.Enviado, r.Estado);
        Assert.Empty(correo.Enviados);
        Assert.Empty(tokens.Tokens);
    }

    [Fact]
    public async Task Solicitar_con_correo_invalido_devuelve_error_de_validacion()
    {
        var (solicitar, _, _, _, _, _, _) = Crear();

        var r = await solicitar.EjecutarAsync("correo-malo", "127.0.0.1", default);

        Assert.Equal(EstadoSolicitudRecuperacion.Invalido, r.Estado);
        Assert.True(r.Errores!.ContainsKey("email"));
    }

    [Fact]
    public async Task Solicitar_guarda_hash_distinto_al_codigo_en_texto_plano_y_envia_codigo_de_6_digitos()
    {
        var (solicitar, _, usuarios, tokens, correo, _, reloj) = Crear();
        usuarios.Lista.Add(Usuario.Crear("ana@correo.com", "hash:vieja-clave", reloj.GetUtcNow()));

        var r = await solicitar.EjecutarAsync("  Ana@Correo.COM ", "127.0.0.1", default);

        Assert.Equal(EstadoSolicitudRecuperacion.Enviado, r.Estado);
        var envio = Assert.Single(correo.Enviados);
        Assert.Equal("ana@correo.com", envio.Email);
        Assert.Equal(6, envio.Codigo.Length);
        Assert.All(envio.Codigo, c => Assert.True(char.IsAsciiDigit(c)));
        Assert.Equal(TokenRecuperacion.DuracionCodigo, envio.Vigencia);

        var tokenGuardado = Assert.Single(tokens.Tokens);
        Assert.DoesNotContain(envio.Codigo, tokenGuardado.TokenHash);
        Assert.Equal(TokenRecuperacion.HashCodigo(envio.Codigo), tokenGuardado.TokenHash);
    }

    [Fact]
    public async Task Nueva_solicitud_invalida_el_codigo_anterior_y_solo_funciona_el_ultimo()
    {
        var (solicitar, restablecer, usuarios, _, correo, _, reloj) = Crear();
        usuarios.Lista.Add(Usuario.Crear("ana@correo.com", "hash:vieja-clave", reloj.GetUtcNow()));

        await solicitar.EjecutarAsync("ana@correo.com", "127.0.0.1", default);
        var primerCodigo = correo.Enviados[0].Codigo;

        reloj.Actual = reloj.Actual.AddMinutes(1);
        await solicitar.EjecutarAsync("ana@correo.com", "127.0.0.1", default);
        var segundoCodigo = correo.Enviados[1].Codigo;

        var fallo = await restablecer.EjecutarAsync("ana@correo.com", primerCodigo, "nueva-clave-1", "127.0.0.1", default);
        Assert.Equal(EstadoRestablecimiento.TokenInvalidoOExpirado, fallo.Estado);

        var ok = await restablecer.EjecutarAsync("ana@correo.com", segundoCodigo, "nueva-clave-1", "127.0.0.1", default);
        Assert.Equal(EstadoRestablecimiento.Actualizada, ok.Estado);
    }

    [Fact]
    public async Task Restablecer_actualiza_hash_incrementa_version_sesion_y_no_permite_reusar_codigo()
    {
        var (solicitar, restablecer, usuarios, _, correo, _, reloj) = Crear();
        var usuario = Usuario.Crear("ana@correo.com", "hash:vieja-clave", reloj.GetUtcNow());
        usuarios.Lista.Add(usuario);
        await solicitar.EjecutarAsync("ana@correo.com", "127.0.0.1", default);
        var codigo = correo.Enviados[0].Codigo;

        var ok = await restablecer.EjecutarAsync("ana@correo.com", codigo, "nueva-clave-segura", "127.0.0.1", default);

        Assert.Equal(EstadoRestablecimiento.Actualizada, ok.Estado);
        Assert.Equal("hash:nueva-clave-segura", usuario.PasswordHash);
        Assert.Equal(1, usuario.VersionSesion);

        var reuso = await restablecer.EjecutarAsync("ana@correo.com", codigo, "otra-clave-segura", "127.0.0.1", default);
        Assert.Equal(EstadoRestablecimiento.TokenInvalidoOExpirado, reuso.Estado);
    }

    [Fact]
    public async Task Restablecer_rechaza_codigo_expirado_y_codigo_bloqueado_tras_max_intentos()
    {
        var (solicitar, restablecer, usuarios, _, correo, _, reloj) = Crear();
        usuarios.Lista.Add(Usuario.Crear("ana@correo.com", "hash:vieja-clave", reloj.GetUtcNow()));
        await solicitar.EjecutarAsync("ana@correo.com", "127.0.0.1", default);
        var codigo = correo.Enviados[0].Codigo;
        var equivocado = codigo == "000000" ? "111111" : "000000";

        for (var i = 0; i < TokenRecuperacion.MaxIntentosFallidos; i++)
        {
            var r = await restablecer.EjecutarAsync("ana@correo.com", equivocado, "nueva-clave-segura", "127.0.0.1", default);
            Assert.Equal(EstadoRestablecimiento.TokenInvalidoOExpirado, r.Estado);
        }

        // Aunque ahora mande el código correcto, el token quedó bloqueado.
        var bloqueado = await restablecer.EjecutarAsync("ana@correo.com", codigo, "nueva-clave-segura", "127.0.0.1", default);
        Assert.Equal(EstadoRestablecimiento.TokenInvalidoOExpirado, bloqueado.Estado);

        // Solicitar nuevo código y dejarlo expirar (> 15 min)
        await solicitar.EjecutarAsync("ana@correo.com", "127.0.0.1", default);
        var nuevoCodigo = correo.Enviados[1].Codigo;
        reloj.Actual = reloj.Actual.Add(TokenRecuperacion.DuracionCodigo).AddSeconds(1);

        var expirado = await restablecer.EjecutarAsync("ana@correo.com", nuevoCodigo, "nueva-clave-segura", "127.0.0.1", default);
        Assert.Equal(EstadoRestablecimiento.TokenInvalidoOExpirado, expirado.Estado);
    }

    [Fact]
    public async Task Restablecer_valida_politica_de_contrasena_y_limites_de_tasa()
    {
        var (solicitar, restablecer, _, _, _, limitador, _) = Crear();

        var debil = await restablecer.EjecutarAsync("ana@correo.com", "123456", "corta", "127.0.0.1", default);
        Assert.Equal(EstadoRestablecimiento.DatosInvalidos, debil.Estado);
        Assert.True(debil.Errores!.ContainsKey("nuevaPassword"));

        limitador.SiguienteSolicitud = new(false, 120);
        var r429Solicitud = await solicitar.EjecutarAsync("ana@correo.com", "127.0.0.1", default);
        Assert.Equal(EstadoSolicitudRecuperacion.LimiteExcedido, r429Solicitud.Estado);
        Assert.Equal(120, r429Solicitud.RetryAfterSegundos);

        limitador.SiguienteRestablecimiento = new(false, 60);
        var r429Reset = await restablecer.EjecutarAsync("ana@correo.com", "123456", "nueva-clave-segura", "127.0.0.1", default);
        Assert.Equal(EstadoRestablecimiento.LimiteExcedido, r429Reset.Estado);
        Assert.Equal(60, r429Reset.RetryAfterSegundos);
    }

    [Fact]
    public void Limitador_en_memoria_limita_por_correo_y_por_ip_y_se_restablece_tras_la_ventana()
    {
        var reloj = new RelojControlable(new DateTimeOffset(2026, 12, 22, 12, 0, 0, TimeSpan.Zero));
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var opciones = Options.Create(new RecuperacionOptions
        {
            MaxSolicitudesPorEmail = 2,
            MaxSolicitudesPorIp = 3,
            VentanaSolicitudMinutos = 15,
        });
        var limitador = new LimitadorRecuperacionMemoria(cache, reloj, opciones);

        // Límite por correo (2) con IPs distintas
        Assert.True(limitador.VerificarSolicitud("uno@correo.com", "10.0.0.1").Permitido);
        Assert.True(limitador.VerificarSolicitud("uno@correo.com", "10.0.0.2").Permitido);
        var bloqueadoEmail = limitador.VerificarSolicitud("uno@correo.com", "10.0.0.3");
        Assert.False(bloqueadoEmail.Permitido);
        Assert.True(bloqueadoEmail.ReintentarEnSegundos > 0);

        // Límite por IP (3) usando correos distintos (10.0.0.4 todavía tiene cupo)
        Assert.True(limitador.VerificarSolicitud("a@correo.com", "10.0.0.4").Permitido);
        Assert.True(limitador.VerificarSolicitud("b@correo.com", "10.0.0.4").Permitido);
        Assert.True(limitador.VerificarSolicitud("c@correo.com", "10.0.0.4").Permitido);
        var bloqueadoIp = limitador.VerificarSolicitud("d@correo.com", "10.0.0.4");
        Assert.False(bloqueadoIp.Permitido);

        // Al pasar 15 minutos, ambas ventanas se liberan
        reloj.Actual = reloj.Actual.AddMinutes(16);
        Assert.True(limitador.VerificarSolicitud("uno@correo.com", "10.0.0.3").Permitido);
        Assert.True(limitador.VerificarSolicitud("d@correo.com", "10.0.0.4").Permitido);
    }
}

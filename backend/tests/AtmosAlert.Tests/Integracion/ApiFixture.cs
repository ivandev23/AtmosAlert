using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text.Json;
using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Entities;
using AtmosAlert.Domain.ValueObjects;
using AtmosAlert.Infrastructure.Persistence;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Testcontainers.PostgreSql;

namespace AtmosAlert.Tests.Integracion;

/// <summary>API completa sobre un PostgreSQL real y desechable. El clima es simulado: nada sale a internet.</summary>
public sealed class ApiFixture : IAsyncLifetime
{
    public const string Password = "clave-de-prueba-123";

    private readonly PostgreSqlContainer _db = new PostgreSqlBuilder("postgres:17").Build();
    private WebApplicationFactory<Program> _app = null!;

    public ClimaSimulado Clima { get; } = new();
    public CorreoSimulado Correo { get; } = new();
    public RelojControlable Reloj { get; } = new();
    public IServiceProvider Servicios => _app.Services;

    public async Task InitializeAsync()
    {
        await _db.StartAsync();
        _app = new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
        {
            b.UseEnvironment("Testing"); // sin user-secrets de la máquina
            b.UseSetting("ConnectionStrings:Default", _db.GetConnectionString());
            b.UseSetting("Jwt:Key", Convert.ToBase64String(RandomNumberGenerator.GetBytes(48)));
            b.UseSetting("Recuperacion:MaxSolicitudesPorIp", "100");
            b.ConfigureTestServices(s =>
            {
                s.AddSingleton<TimeProvider>(Reloj);
                s.AddSingleton<IWeatherProvider>(Clima);
                s.AddSingleton<IAlertProvider, SinAlertas>();
                s.AddSingleton<INoticiasProvider, SinNoticias>();
                s.AddSingleton<IObservationProvider, SinEstaciones>();
                s.AddSingleton<IServicioCorreo>(Correo);
            });
        });
        await using var ambito = Servicios.CreateAsyncScope();
        await ambito.ServiceProvider.GetRequiredService<AtmosAlertDbContext>().Database.MigrateAsync();
    }

    public async Task DisposeAsync()
    {
        await _app.DisposeAsync();
        await _db.DisposeAsync();
    }

    public HttpClient Anonimo() => _app.CreateClient();

    public static string EmailNuevo() => $"u{Guid.NewGuid():N}@correo.com";

    /// <summary>Registra una cuenta, inicia sesión y devuelve un cliente con su token.</summary>
    public async Task<HttpClient> UsuarioNuevoAsync(string? email = null)
    {
        email ??= EmailNuevo();
        var cliente = Anonimo();
        (await cliente.PostAsJsonAsync("/api/auth/registro", new { email, password = Password })).EnsureSuccessStatusCode();
        var login = await cliente.PostAsJsonAsync("/api/auth/login", new { email, password = Password });
        var sesion = await login.EnsureSuccessStatusCode().Content.ReadFromJsonAsync<JsonElement>();
        cliente.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", sesion.GetProperty("token").GetString());
        return cliente;
    }

    public async Task<T> ConBaseAsync<T>(Func<AtmosAlertDbContext, Task<T>> accion)
    {
        await using var ambito = Servicios.CreateAsyncScope();
        return await accion(ambito.ServiceProvider.GetRequiredService<AtmosAlertDbContext>());
    }
}

[CollectionDefinition("api")]
public sealed class ColeccionApi : ICollectionFixture<ApiFixture>;

/// <summary>Siete días iguales: 12–20 °C, 5 % de lluvia, UV 3 y viento de 20 km/h.</summary>
public sealed class ClimaSimulado : IWeatherProvider
{
    public Task<Pronostico> GetForecastAsync(GeoPoint point, int dias, CancellationToken ct)
    {
        var hoy = DateOnly.FromDateTime(DateTime.UtcNow);
        var lista = Enumerable.Range(0, dias)
            .Select(i => new PronosticoDiario(hoy.AddDays(i), 0, 12, 20, 5, 20, 3)).ToList();
        return Task.FromResult(new Pronostico("UTC", new ClimaActual("2026-01-01T12:00", 18, 18, 50, 20, 0), lista));
    }
}

public sealed class SinAlertas : IAlertProvider
{
    public Task<ResultadoAlertas> GetActiveAsync(GeoPoint point, CancellationToken ct) =>
        Task.FromResult(ResultadoAlertas.SinCobertura());
}

public sealed class SinEstaciones : IObservationProvider
{
    public Task<ResultadoObservacion> GetNearestAsync(GeoPoint point, CancellationToken ct) =>
        Task.FromResult(ResultadoObservacion.SinCobertura());
}

public sealed class SinNoticias : INoticiasProvider
{
    public Task<CatalogoNoticias> ObtenerCatalogoAsync(CancellationToken ct) =>
        Task.FromResult(new CatalogoNoticias(EstadoNoticias.Ok, []));
}

public sealed class CorreoSimulado : IServicioCorreo
{
    public List<(string Email, string Codigo, TimeSpan Vigencia)> Enviados { get; } = [];

    public Task EnviarCodigoRecuperacionAsync(string emailDestino, string codigo, TimeSpan vigencia, CancellationToken ct)
    {
        lock (Enviados) Enviados.Add((emailDestino, codigo, vigencia));
        return Task.CompletedTask;
    }
}

public sealed class RelojControlable : TimeProvider
{
    private long _offsetTicks;

    public void Avanzar(TimeSpan duracion) => Interlocked.Add(ref _offsetTicks, duracion.Ticks);
    public void Restaurar() => Interlocked.Exchange(ref _offsetTicks, 0);

    public override DateTimeOffset GetUtcNow() =>
        DateTimeOffset.UtcNow.AddTicks(Interlocked.Read(ref _offsetTicks));
}

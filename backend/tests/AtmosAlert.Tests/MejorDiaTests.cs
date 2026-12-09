using AtmosAlert.Application.Ports;
using AtmosAlert.Application.UseCases;
using AtmosAlert.Domain.Entities;
using AtmosAlert.Domain.Services;
using AtmosAlert.Domain.ValueObjects;
using Microsoft.Extensions.Logging.Abstractions;

namespace AtmosAlert.Tests;

public class MejorDiaTests
{
    private static readonly DateTimeOffset Ahora = new(2026, 6, 1, 12, 0, 0, TimeSpan.Zero);
    private static readonly GeoPoint Punto = new(37.69, -97.33);

    private sealed class FakeClock : TimeProvider { public override DateTimeOffset GetUtcNow() => Ahora; }

    private sealed class FakeWeather : IWeatherProvider
    {
        public Task<Pronostico> GetForecastAsync(GeoPoint point, int dias, CancellationToken ct)
        {
            var d = Enumerable.Range(0, 3).Select(i => new PronosticoDiario(
                DateOnly.FromDateTime(Ahora.Date).AddDays(i), 0, 12, 20, 5, 10, 3)).ToList();
            return Task.FromResult(new Pronostico("UTC", new ClimaActual("x", 20, 20, 50, 10, 0), d));
        }
    }

    private sealed class FakeAlerts(Func<ResultadoAlertas> f) : IAlertProvider
    {
        public Task<ResultadoAlertas> GetActiveAsync(GeoPoint point, CancellationToken ct) => Task.FromResult(f());
    }

    private sealed class ThrowingAlerts : IAlertProvider
    {
        public Task<ResultadoAlertas> GetActiveAsync(GeoPoint point, CancellationToken ct) =>
            throw new HttpRequestException("caído");
    }

    private static ConsultarMejorDia Crear(IAlertProvider alertas) =>
        new(new ConsultarPronostico(new FakeWeather()),
            new ConsultarAlertas(alertas, NullLogger<ConsultarAlertas>.Instance), new FakeClock());

    [Fact]
    public async Task Alerta_vigente_fuerza_no_conviene_aunque_el_puntaje_sea_100()
    {
        var alerta = new AlertaClima("Tornado Warning", "Extreme", "t", "Sedgwick", null, Ahora.AddHours(5));
        var r = await Crear(new FakeAlerts(() => ResultadoAlertas.Ok([alerta])))
            .EjecutarAsync(Punto, Actividad.Correr, default);

        var hoy = r.Dias[0];
        Assert.Equal(100, hoy.Puntaje);
        Assert.True(hoy.HayAlerta);
        Assert.Equal(Recomendacion.NoConviene, hoy.Recomendacion);
        Assert.Contains("Tornado Warning", hoy.Motivo);
        Assert.Equal(Recomendacion.Conviene, r.Dias[2].Recomendacion);
    }

    [Fact]
    public async Task Alerta_vencida_no_afecta()
    {
        var alerta = new AlertaClima("Flood", "Moderate", "t", "z", null, Ahora.AddHours(-1));
        var r = await Crear(new FakeAlerts(() => ResultadoAlertas.Ok([alerta])))
            .EjecutarAsync(Punto, Actividad.Correr, default);
        Assert.All(r.Dias, d => Assert.False(d.HayAlerta));
    }

    [Fact]
    public async Task Si_alertas_fallan_se_indica_y_no_se_finge_que_no_hay()
    {
        var r = await Crear(new ThrowingAlerts()).EjecutarAsync(Punto, Actividad.Moto, default);
        Assert.Equal(EstadoAlertas.NoDisponible, r.EstadoAlertas);
        Assert.NotEmpty(r.Dias);
    }

    [Fact]
    public async Task Sin_cobertura_se_informa()
    {
        var r = await Crear(new FakeAlerts(ResultadoAlertas.SinCobertura)).EjecutarAsync(Punto, Actividad.Viaje, default);
        Assert.Equal(EstadoAlertas.SinCobertura, r.EstadoAlertas);
    }

    [Fact]
    public async Task Mejor_fecha_ignora_dias_con_alerta()
    {
        var alerta = new AlertaClima("Wind", "Moderate", "t", "z", null, Ahora.AddHours(5));
        var r = await Crear(new FakeAlerts(() => ResultadoAlertas.Ok([alerta])))
            .EjecutarAsync(Punto, Actividad.Correr, default);
        Assert.Equal(DateOnly.FromDateTime(Ahora.Date).AddDays(1), r.MejorFecha);
    }
}

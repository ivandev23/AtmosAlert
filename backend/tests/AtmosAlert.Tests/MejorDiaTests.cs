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

    private sealed class FakeWeather(IReadOnlyList<PronosticoDiario>? dias3 = null) : IWeatherProvider
    {
        public Task<Pronostico> GetForecastAsync(GeoPoint point, int dias, CancellationToken ct)
        {
            var d = dias3 ?? Enumerable.Range(0, 3).Select(i => new PronosticoDiario(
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
        Assert.Contains("Advertencia de tornado", hoy.Motivo);
        Assert.Equal("Advertencia de tornado", hoy.AlertaEvento);
        Assert.Equal("tornado", hoy.AlertaCategoria);
        Assert.Equal("Extrema", hoy.AlertaSeveridad);
        Assert.Equal("Sedgwick", hoy.AlertaZona);
        Assert.False(string.IsNullOrWhiteSpace(hoy.AlertaDescripcion));
        Assert.False(string.IsNullOrWhiteSpace(hoy.AlertaRecomendacion));
        Assert.Equal(alerta.Expira, hoy.AlertaExpira);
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

    [Fact]
    public async Task Mejor_fecha_prefiere_el_dia_que_cumple_todo()
    {
        var hoy = DateOnly.FromDateTime(Ahora.Date);
        PronosticoDiario Dia(int i, double viento) => new(hoy.AddDays(i), 0, 12, 20, 5, viento, 3);
        var caso = new ConsultarMejorDia(
            new ConsultarPronostico(new FakeWeather([Dia(0, 25.01), Dia(1, 25)])),
            new ConsultarAlertas(new FakeAlerts(() => ResultadoAlertas.Ok([])), NullLogger<ConsultarAlertas>.Instance),
            new FakeClock());

        var r = await caso.EjecutarAsync(Punto, Actividad.Correr, default);

        Assert.Equal(100, r.Dias[0].Puntaje); // el exceso se pierde al redondear
        Assert.Equal(Recomendacion.ConPrecaucion, r.Dias[0].Recomendacion);
        Assert.Equal(hoy.AddDays(1), r.MejorFecha);
    }

    [Fact]
    public async Task Usa_los_limites_recibidos_en_vez_de_los_genericos()
    {
        var estrictos = LimitesPorActividad.Para(Actividad.Correr) with { TemperaturaMaximaC = 15 };
        var r = await Crear(new FakeAlerts(() => ResultadoAlertas.Ok([])))
            .EjecutarAsync(Punto, Actividad.Correr, estrictos, UnidadTemperatura.F, default);

        Assert.All(r.Dias, d => Assert.Equal(Recomendacion.ConPrecaucion, d.Recomendacion));
        Assert.Contains("59 °F", r.Dias[0].Motivo);
    }
}

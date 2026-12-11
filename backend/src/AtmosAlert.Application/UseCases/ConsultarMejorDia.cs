using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Entities;
using AtmosAlert.Domain.Services;
using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Application.UseCases;

public sealed record DiaEvaluado(
    DateOnly Fecha, int Puntaje, Recomendacion Recomendacion, bool HayAlerta,
    string Motivo, ResultadoPuntaje Detalle,
    int CodigoClima, double ProbabilidadLluviaPct, double LimiteLluviaPct,
    double TemperaturaMinC, double TemperaturaMaxC, double LimiteTemperaturaMinC, double LimiteTemperaturaMaxC);

public sealed record MejorDiaResultado(
    Actividad Actividad, EstadoAlertas EstadoAlertas, IReadOnlyList<DiaEvaluado> Dias, DateOnly? MejorFecha);

public sealed class ConsultarMejorDia(ConsultarPronostico pronostico, ConsultarAlertas alertas, TimeProvider reloj)
{
    public async Task<MejorDiaResultado> EjecutarAsync(GeoPoint punto, Actividad actividad, CancellationToken ct)
    {
        var tareaPronostico = pronostico.EjecutarAsync(punto, ct);
        var tareaAlertas = alertas.EjecutarAsync(punto, ct);
        await Task.WhenAll(tareaPronostico, tareaAlertas);

        var datos = await tareaPronostico;
        var resAlertas = await tareaAlertas;
        var ahora = reloj.GetUtcNow();
        var limites = LimitesPorActividad.Para(actividad);

        var dias = datos.Dias.Select(d => Evaluar(d, limites, resAlertas.Alertas, ahora)).ToList();

        DateOnly? mejor = dias
            .Where(d => d.Recomendacion != Recomendacion.NoConviene)
            .OrderByDescending(d => d.Puntaje).ThenBy(d => d.Fecha)
            .Select(d => (DateOnly?)d.Fecha).FirstOrDefault();

        return new MejorDiaResultado(actividad, resAlertas.Estado, dias, mejor);
    }

    private static DiaEvaluado Evaluar(
        PronosticoDiario d, LimitesActividad limites, IReadOnlyList<AlertaClima> alertas, DateTimeOffset ahora)
    {
        var r = MotorPuntaje.Calcular(
            new DatosDia(d.ProbabilidadLluviaPct, d.TemperaturaMinC, d.TemperaturaMaxC, d.VientoKmh, d.Uv), limites);
        var activa = alertas.FirstOrDefault(a => a.AfectaFecha(d.Fecha, ahora));
        var hayAlerta = activa is not null;
        var rec = MotorPuntaje.Clasificar(r.Puntaje, hayAlerta);
        var motivo = hayAlerta
            ? $"Alerta vigente: {activa!.Evento}. {string.Join(" ", r.Motivos)}"
            : string.Join(" ", r.Motivos);
        return new DiaEvaluado(
            d.Fecha, r.Puntaje, rec, hayAlerta, motivo, r,
            d.CodigoClima, d.ProbabilidadLluviaPct, limites.LluviaMaximaPct,
            d.TemperaturaMinC, d.TemperaturaMaxC, limites.TemperaturaMinimaC, limites.TemperaturaMaximaC);
    }
}

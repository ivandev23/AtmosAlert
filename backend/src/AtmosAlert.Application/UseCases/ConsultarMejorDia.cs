using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Entities;
using AtmosAlert.Domain.Services;
using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Application.UseCases;

public sealed record DiaEvaluado(
    DateOnly Fecha, int Puntaje, Recomendacion Recomendacion, bool HayAlerta,
    string Motivo, ResultadoPuntaje Detalle,
    int CodigoClima, double ProbabilidadLluviaPct, double LimiteLluviaPct,
    double TemperaturaMinC, double TemperaturaMaxC, double LimiteTemperaturaMinC, double LimiteTemperaturaMaxC,
    string? AlertaEvento = null,
    string? AlertaCategoria = null,
    string? AlertaSeveridad = null,
    string? AlertaDescripcion = null,
    string? AlertaRecomendacion = null,
    string? AlertaZona = null,
    DateTimeOffset? AlertaExpira = null,
    string? AlertaTipo = null,
    string? AlertaUrgencia = null,
    string? AlertaCerteza = null,
    string? AlertaEventoOriginal = null,
    string? AlertaTitularOriginal = null,
    string? AlertaDescripcionOriginal = null,
    string? AlertaInstruccionOriginal = null,
    bool AlertaTraduccionAutomatica = false,
    bool AlertaTraduccionFallida = false,
    string? AlertaZonaHorariaNws = null,
    DateTimeOffset? AlertaInicio = null);

public sealed record MejorDiaResultado(
    Actividad Actividad, EstadoAlertas EstadoAlertas, IReadOnlyList<DiaEvaluado> Dias, DateOnly? MejorFecha);

public sealed class ConsultarMejorDia(ConsultarPronostico pronostico, ConsultarAlertas alertas, TimeProvider reloj)
{
    /// <summary>Con los límites genéricos de la actividad.</summary>
    public Task<MejorDiaResultado> EjecutarAsync(GeoPoint punto, Actividad actividad, CancellationToken ct) =>
        EjecutarAsync(punto, actividad, LimitesPorActividad.Para(actividad), UnidadTemperatura.C, ct);

    public async Task<MejorDiaResultado> EjecutarAsync(
        GeoPoint punto, Actividad actividad, LimitesActividad limites, UnidadTemperatura unidad, CancellationToken ct)
    {
        var tareaPronostico = pronostico.EjecutarAsync(punto, ct);
        var tareaAlertas = alertas.EjecutarAsync(punto, ct);
        await Task.WhenAll(tareaPronostico, tareaAlertas);

        var datos = await tareaPronostico;
        var resAlertas = await tareaAlertas;
        var ahora = reloj.GetUtcNow();

        var dias = datos.Dias.Select(d => Evaluar(d, limites, unidad, resAlertas.Alertas, ahora)).ToList();

        DateOnly? mejor = dias
            .Where(d => d.Recomendacion != Recomendacion.NoConviene)
            .OrderByDescending(d => d.Detalle.CumpleLimites).ThenByDescending(d => d.Puntaje).ThenBy(d => d.Fecha)
            .Select(d => (DateOnly?)d.Fecha).FirstOrDefault();

        return new MejorDiaResultado(actividad, resAlertas.Estado, dias, mejor);
    }

    private static DiaEvaluado Evaluar(
        PronosticoDiario d, LimitesActividad limites, UnidadTemperatura unidad,
        IReadOnlyList<AlertaClima> alertas, DateTimeOffset ahora)
    {
        var r = MotorPuntaje.Calcular(
            new DatosDia(d.ProbabilidadLluviaPct, d.TemperaturaMinC, d.TemperaturaMaxC, d.VientoKmh, d.Uv), limites, unidad);
        var activa = alertas.FirstOrDefault(a => a.AfectaFecha(d.Fecha, ahora));
        var hayAlerta = activa is not null;
        var infoAlerta = activa is null ? null : TraductorAlertasNws.Traducir(activa.Evento);
        var alertaCategoria = activa is null
            ? null
            : activa.Categoria != "general" ? activa.Categoria : infoAlerta!.Categoria;
        var alertaSeveridad = activa is null ? null : TraductorAlertasNws.TraducirSeveridad(activa.Severidad);
        var alertaDescripcion = activa is null
            ? null
            : string.IsNullOrWhiteSpace(activa.Descripcion) ? infoAlerta!.Significado : activa.Descripcion;
        var alertaRecomendacion = activa is null
            ? null
            : string.IsNullOrWhiteSpace(activa.Recomendacion) ? infoAlerta!.ComoEvitarPeligro : activa.Recomendacion;
        var rec = MotorPuntaje.Clasificar(r.Puntaje, hayAlerta, r.CumpleLimites);
        var motivo = hayAlerta
            ? $"Alerta vigente: {infoAlerta!.EventoEs}. {string.Join(" ", r.Motivos)}"
            : string.Join(" ", r.Motivos);
        return new DiaEvaluado(
            d.Fecha, r.Puntaje, rec, hayAlerta, motivo, r,
            d.CodigoClima, d.ProbabilidadLluviaPct, limites.LluviaMaximaPct,
            d.TemperaturaMinC, d.TemperaturaMaxC, limites.TemperaturaMinimaC, limites.TemperaturaMaximaC,
            infoAlerta?.EventoEs, alertaCategoria, alertaSeveridad,
            alertaDescripcion, alertaRecomendacion, activa?.Zona, activa?.Expira,
            activa?.Tipo ?? infoAlerta?.Tipo, activa?.Urgencia, activa?.Certeza,
            activa?.EventoOriginal, activa?.TitularOriginal, activa?.DescripcionOriginal, activa?.InstruccionOriginal,
            activa?.TraduccionAutomatica ?? false, activa?.TraduccionFallida ?? false,
            activa?.ZonaHorariaNws, activa?.Inicio);
    }
}

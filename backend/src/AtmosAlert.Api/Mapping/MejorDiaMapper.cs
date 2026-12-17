using AtmosAlert.Application.UseCases;

namespace AtmosAlert.Api.Mapping;

/// <summary>Respuesta común de /api/mejor-dia y /api/favoritos/{id}/mejor-dia.</summary>
public static class MejorDiaMapper
{
    public static object A(MejorDiaResultado r) =>
        new
        {
            actividad = r.Actividad.ToString().ToLowerInvariant(),
            estadoAlertas = RespuestaMapper.Estado(r.EstadoAlertas),
            mejorFecha = r.MejorFecha,
            dias = r.Dias.Select(d => new
            {
                fecha = d.Fecha,
                puntaje = d.Puntaje,
                recomendacion = RespuestaMapper.Codigo(d.Recomendacion),
                etiqueta = RespuestaMapper.Etiqueta(d.Recomendacion),
                hayAlerta = d.HayAlerta,
                alertaEvento = d.AlertaEvento,
                alertaCategoria = d.AlertaCategoria,
                alertaSeveridad = d.AlertaSeveridad,
                alertaDescripcion = d.AlertaDescripcion,
                alertaRecomendacion = d.AlertaRecomendacion,
                alertaZona = d.AlertaZona,
                alertaExpira = d.AlertaExpira,
                alertaTipo = d.AlertaTipo,
                alertaUrgencia = d.AlertaUrgencia,
                alertaCerteza = d.AlertaCerteza,
                alertaEventoOriginal = d.AlertaEventoOriginal,
                alertaTitularOriginal = d.AlertaTitularOriginal,
                alertaDescripcionOriginal = d.AlertaDescripcionOriginal,
                alertaInstruccionOriginal = d.AlertaInstruccionOriginal,
                alertaTraduccionAutomatica = d.AlertaTraduccionAutomatica,
                alertaTraduccionFallida = d.AlertaTraduccionFallida,
                alertaZonaHorariaNws = d.AlertaZonaHorariaNws,
                alertaInicio = d.AlertaInicio,
                motivo = d.Motivo,
                codigoClima = d.CodigoClima,
                probabilidadLluvia = d.ProbabilidadLluviaPct,
                limiteLluvia = d.LimiteLluviaPct,
                temperaturaMin = d.TemperaturaMinC,
                temperaturaMax = d.TemperaturaMaxC,
                limiteTemperaturaMin = d.LimiteTemperaturaMinC,
                limiteTemperaturaMax = d.LimiteTemperaturaMaxC,
                detalle = new
                {
                    lluvia = d.Detalle.PuntosLluvia,
                    temperatura = d.Detalle.PuntosTemperatura,
                    viento = d.Detalle.PuntosViento,
                    uv = d.Detalle.PuntosUv,
                },
            }),
        };
}

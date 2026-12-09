using AtmosAlert.Domain.Entities;
using AtmosAlert.Domain.Services;

namespace AtmosAlert.Api.Mapping;

public static class RespuestaMapper
{
    public static string Estado(EstadoAlertas estado) => estado switch
    {
        EstadoAlertas.Ok => "ok",
        EstadoAlertas.SinCobertura => "sin_cobertura",
        _ => "no_disponible",
    };

    public static string Codigo(Recomendacion recomendacion) => recomendacion switch
    {
        Recomendacion.Conviene => "conviene",
        Recomendacion.ConPrecaucion => "con_precaucion",
        _ => "no_conviene",
    };

    public static string Etiqueta(Recomendacion recomendacion) => recomendacion switch
    {
        Recomendacion.Conviene => "Conviene",
        Recomendacion.ConPrecaucion => "Con precaución",
        _ => "No conviene",
    };
}

using AtmosAlert.Domain.ValueObjects;
using Microsoft.AspNetCore.Mvc;

namespace AtmosAlert.Api.Controllers;

/// <summary>Actividades disponibles y sus límites por defecto.</summary>
[ApiController]
[Route("api/actividades")]
public sealed class ActividadesController : ControllerBase
{
    [HttpGet]
    public IActionResult Get() => Ok(Enum.GetValues<Actividad>().Select(a =>
    {
        var l = LimitesPorActividad.Para(a);
        return new
        {
            actividad = a.ToString().ToLowerInvariant(),
            lluviaMaximaPct = l.LluviaMaximaPct,
            vientoMaximoKmh = l.VientoMaximoKmh,
            temperaturaMinimaC = l.TemperaturaMinimaC,
            temperaturaMaximaC = l.TemperaturaMaximaC,
            uvMaximo = l.UvMaximo,
        };
    }));
}

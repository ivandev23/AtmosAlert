using System.Text.Json;
using AtmosAlert.Infrastructure.Weather;

namespace AtmosAlert.Tests;

public class AlertasTests
{
    [Fact]
    public void Mapear_prioriza_effective_sobre_onset_futuro_para_no_ocultar_alertas_activas()
    {
        const string json = """
        {
          "features": [
            {
              "properties": {
                "effective": "2026-12-09T09:57:00-08:00",
                "onset": "2026-12-10T13:00:00-08:00",
                "expires": "2026-12-10T02:00:00-08:00",
                "ends": "2026-12-11T22:00:00-08:00",
                "event": "Winter Storm Warning",
                "severity": "Moderate",
                "headline": "Winter Storm Warning issued December 9 at 9:57AM PST until December 11 at 10:00PM PST",
                "areaDesc": "North Oregon Cascades; South Washington Cascades"
              }
            }
          ]
        }
        """;

        using var doc = JsonDocument.Parse(json);
        var res = NwsAlertProvider.Mapear(doc.RootElement);
        var alerta = Assert.Single(res.Alertas);

        // El aviso ya entró en vigor el 9 de diciembre a las 21:19 PST (antes del onset del día 10).
        var ahora = new DateTimeOffset(2026, 12, 9, 21, 19, 0, TimeSpan.FromHours(-8));
        Assert.Equal(new DateTimeOffset(2026, 12, 9, 9, 57, 0, TimeSpan.FromHours(-8)), alerta.Inicio);
        Assert.True(alerta.EstaVigente(ahora));
        Assert.Equal("Advertencia de tormenta invernal", alerta.Evento);
        Assert.Equal("Moderada", alerta.Severidad);
        Assert.Equal("invierno", alerta.Categoria);
        Assert.False(string.IsNullOrWhiteSpace(alerta.Descripcion));
        Assert.False(string.IsNullOrWhiteSpace(alerta.Recomendacion));
        Assert.StartsWith("Advertencia de tormenta invernal", alerta.Titular);
    }

    [Fact]
    public void Mapear_usa_sent_o_onset_cuando_falta_effective()
    {
        const string json = """
        {
          "features": [
            {
              "properties": {
                "sent": "2026-12-09T20:00:00-08:00",
                "onset": "2026-12-10T08:00:00-08:00",
                "expires": "2026-12-10T20:00:00-08:00",
                "event": "Wind Advisory",
                "severity": "Moderate"
              }
            }
          ]
        }
        """;

        using var doc = JsonDocument.Parse(json);
        var res = NwsAlertProvider.Mapear(doc.RootElement);
        var alerta = Assert.Single(res.Alertas);
        var ahora = new DateTimeOffset(2026, 12, 9, 21, 0, 0, TimeSpan.FromHours(-8));

        Assert.True(alerta.EstaVigente(ahora));
        Assert.Equal("Aviso de viento", alerta.Evento);
        Assert.Equal("viento", alerta.Categoria);
    }

    [Theory]
    [InlineData("Flood Watch", "Severe", "Vigilancia de inundaciones", "Severa", "inundacion")]
    [InlineData("Flood Advisory", "Minor", "Aviso de inundación", "Menor", "inundacion")]
    [InlineData("Tornado Watch", "Extreme", "Vigilancia de tornado", "Extrema", "tornado")]
    [InlineData("Winter Weather Advisory", "Moderate", "Aviso de clima invernal", "Moderada", "invierno")]
    public void Mapear_traduce_eventos_severidades_y_asigna_categoria_y_recomendacion(
        string eventoNws, string severidadNws, string eventoEsperado, string severidadEsperada, string categoriaEsperada)
    {
        var json = $$"""
        {
          "features": [
            {
              "properties": {
                "effective": "2026-12-14T06:00:00Z",
                "expires": "2026-12-15T06:00:00Z",
                "event": "{{eventoNws}}",
                "severity": "{{severidadNws}}",
                "headline": "{{eventoNws}} issued December 14",
                "areaDesc": "Sumter, FL"
              }
            }
          ]
        }
        """;

        using var doc = JsonDocument.Parse(json);
        var res = NwsAlertProvider.Mapear(doc.RootElement);
        var alerta = Assert.Single(res.Alertas);

        Assert.Equal(eventoEsperado, alerta.Evento);
        Assert.Equal(severidadEsperada, alerta.Severidad);
        Assert.Equal(categoriaEsperada, alerta.Categoria);
        Assert.DoesNotContain("issued", alerta.Titular, StringComparison.OrdinalIgnoreCase);
        Assert.False(string.IsNullOrWhiteSpace(alerta.Descripcion));
        Assert.False(string.IsNullOrWhiteSpace(alerta.Recomendacion));
    }
}

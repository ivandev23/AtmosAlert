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
        Assert.Equal("Winter Storm Warning", alerta.Evento);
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
    }
}

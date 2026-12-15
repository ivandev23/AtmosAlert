using System.Globalization;
using System.Net;
using System.Text.Json;
using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Entities;
using AtmosAlert.Domain.Services;
using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Infrastructure.Weather;

public sealed class NwsAlertProvider(HttpClient http) : IAlertProvider
{
    public async Task<ResultadoAlertas> GetActiveAsync(GeoPoint point, CancellationToken ct)
    {
        var lat = point.Latitud.ToString("0.####", CultureInfo.InvariantCulture);
        var lon = point.Longitud.ToString("0.####", CultureInfo.InvariantCulture);

        using var req = new HttpRequestMessage(HttpMethod.Get, $"alerts/active?point={lat},{lon}");
        req.Headers.Accept.ParseAdd("application/geo+json");
        using var resp = await http.SendAsync(req, ct);

        // El NWS responde 400/404 "out of bounds" para puntos fuera de su cobertura (EE. UU.).
        if (resp.StatusCode is HttpStatusCode.BadRequest or HttpStatusCode.NotFound)
            return ResultadoAlertas.SinCobertura();

        resp.EnsureSuccessStatusCode();

        await using var stream = await resp.Content.ReadAsStreamAsync(ct);
        using var doc = await JsonDocument.ParseAsync(stream, cancellationToken: ct);
        return Mapear(doc.RootElement);
    }

    public static ResultadoAlertas Mapear(JsonElement root, DateTimeOffset? respaldoExpira = null)
    {
        if (!root.TryGetProperty("features", out var features) || features.ValueKind != JsonValueKind.Array)
            return ResultadoAlertas.Ok([]);

        var alertas = new List<AlertaClima>();
        foreach (var f in features.EnumerateArray())
        {
            if (!f.TryGetProperty("properties", out var p) || p.ValueKind != JsonValueKind.Object)
                continue;

            // effective marca cuando entra en vigor el aviso del NWS; onset puede apuntar horas
            // adelante al inicio físico del fenómeno (p. ej. tormenta invernal o viento mañana).
            var inicio = Fecha(p, "effective") ?? Fecha(p, "sent") ?? Fecha(p, "onset");
            var expira = Fecha(p, "ends") ?? Fecha(p, "expires")
                         ?? respaldoExpira ?? DateTimeOffset.UtcNow.AddDays(1); // sin fecha de fin: se conserva la alerta

            var info = TraductorAlertasNws.Traducir(Texto(p, "event"));
            var severidad = TraductorAlertasNws.TraducirSeveridad(Texto(p, "severity"));
            var titular = TraductorAlertasNws.FormatearTitular(info.EventoEs, inicio, expira, Texto(p, "headline"));

            alertas.Add(new AlertaClima(
                info.EventoEs,
                severidad,
                titular,
                Texto(p, "areaDesc") ?? "",
                inicio,
                expira,
                info.Categoria,
                info.Significado,
                info.ComoEvitarPeligro));
        }
        return ResultadoAlertas.Ok(alertas);
    }

    private static string? Texto(JsonElement e, string campo) =>
        e.TryGetProperty(campo, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;

    private static DateTimeOffset? Fecha(JsonElement e, string campo) =>
        Texto(e, campo) is { } s && DateTimeOffset.TryParse(s, CultureInfo.InvariantCulture, out var d) ? d : null;
}

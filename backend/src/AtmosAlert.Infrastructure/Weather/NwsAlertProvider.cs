using System.Globalization;
using System.Net;
using System.Text.Json;
using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Entities;
using AtmosAlert.Domain.Services;
using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Infrastructure.Weather;

public sealed class NwsAlertProvider(
    HttpClient http,
    IServicioTraduccionAlertas? traductor = null) : IAlertProvider
{
    public async Task<ResultadoAlertas> GetActiveAsync(GeoPoint point, CancellationToken ct)
    {
        var lat = point.Latitud.ToString("0.####", CultureInfo.InvariantCulture);
        var lon = point.Longitud.ToString("0.####", CultureInfo.InvariantCulture);

        using var resp = await EnviarConReintentoAsync($"alerts/active?point={lat},{lon}", ct);

        // El NWS responde 400/404 "out of bounds" para puntos fuera de su cobertura (EE. UU.).
        if (resp.StatusCode is HttpStatusCode.BadRequest or HttpStatusCode.NotFound)
            return ResultadoAlertas.SinCobertura();

        resp.EnsureSuccessStatusCode();

        await using var stream = await resp.Content.ReadAsStreamAsync(ct);
        using var doc = await JsonDocument.ParseAsync(stream, cancellationToken: ct);
        return await MapearAsync(doc.RootElement, traductor, ct: ct);
    }

    private async Task<HttpResponseMessage> EnviarConReintentoAsync(string url, CancellationToken ct)
    {
        for (var intento = 0; ; intento++)
        {
            using var req = new HttpRequestMessage(HttpMethod.Get, url);
            req.Headers.Accept.ParseAdd("application/geo+json");
            try
            {
                var resp = await http.SendAsync(req, ct);
                if (intento == 0 && (int)resp.StatusCode >= 500)
                {
                    resp.Dispose();
                    await Task.Delay(120, ct);
                    continue;
                }
                return resp;
            }
            catch (Exception ex) when (intento == 0 && (ex is HttpRequestException || (ex is OperationCanceledException && !ct.IsCancellationRequested)))
            {
                await Task.Delay(120, ct);
            }
        }
    }

    public static ResultadoAlertas Mapear(JsonElement root, DateTimeOffset? respaldoExpira = null) =>
        MapearAsync(root, traductor: null, respaldoExpira, CancellationToken.None).GetAwaiter().GetResult();

    public static async Task<ResultadoAlertas> MapearAsync(
        JsonElement root,
        IServicioTraduccionAlertas? traductor,
        DateTimeOffset? respaldoExpira = null,
        CancellationToken ct = default)
    {
        if (!root.TryGetProperty("features", out var features) || features.ValueKind != JsonValueKind.Array)
            return ResultadoAlertas.Ok([]);

        var alertas = new List<AlertaClima>();
        foreach (var f in features.EnumerateArray())
        {
            if (!f.TryGetProperty("properties", out var p) || p.ValueKind != JsonValueKind.Object)
                continue;

            var idAlerta = Texto(p, "id") ?? Texto(f, "id") ?? "";

            // effective marca cuando entra en vigor el aviso del NWS; onset puede apuntar horas
            // adelante al inicio físico del fenómeno (p. ej. tormenta invernal o viento mañana).
            var inicio = Fecha(p, "effective") ?? Fecha(p, "sent") ?? Fecha(p, "onset");
            var expira = Fecha(p, "ends") ?? Fecha(p, "expires")
                         ?? respaldoExpira ?? DateTimeOffset.UtcNow.AddDays(1); // sin fecha de fin: se conserva la alerta

            var eventoOriginal = Texto(p, "event");
            var titularOriginal = Texto(p, "headline");
            var descOriginal = Texto(p, "description");
            var instOriginal = Texto(p, "instruction");

            var info = TraductorAlertasNws.Traducir(eventoOriginal);
            var severidad = TraductorAlertasNws.TraducirSeveridad(Texto(p, "severity"));
            var urgencia = TraductorAlertasNws.TraducirUrgencia(Texto(p, "urgency"));
            var certeza = TraductorAlertasNws.TraducirCerteza(Texto(p, "certainty"));

            var falloTraduccion = false;
            var esAuto = false;

            var titular = TraductorAlertasNws.FormatearTitular(info.EventoEs, inicio, expira, titularOriginal);
            var descripcion = info.Significado;
            var recomendacion = info.ComoEvitarPeligro;

            if (traductor is not null)
            {
                if (!string.IsNullOrWhiteSpace(descOriginal))
                {
                    var trDesc = await traductor.TraducirCampoAsync(idAlerta, "description", descOriginal, ct);
                    descripcion = trDesc.Texto;
                    esAuto |= trDesc.EsAutomatica;
                    falloTraduccion |= trDesc.Fallo;
                }

                if (!string.IsNullOrWhiteSpace(instOriginal))
                {
                    var trInst = await traductor.TraducirCampoAsync(idAlerta, "instruction", instOriginal, ct);
                    recomendacion = trInst.Texto;
                    esAuto |= trInst.EsAutomatica;
                    falloTraduccion |= trInst.Fallo;
                }
            }
            else
            {
                if (!string.IsNullOrWhiteSpace(descOriginal))
                    descripcion = NormalizadorAlertasNws.ConvertirUnidades(NormalizadorAlertasNws.NormalizarTexto(descOriginal));
                if (!string.IsNullOrWhiteSpace(instOriginal))
                    recomendacion = NormalizadorAlertasNws.ConvertirUnidades(NormalizadorAlertasNws.NormalizarTexto(instOriginal));
            }

            var zonaHorariaRef = FormatearOffsetNws(inicio ?? expira);

            alertas.Add(new AlertaClima(
                info.EventoEs,
                severidad,
                titular,
                Texto(p, "areaDesc") ?? "",
                inicio,
                expira,
                info.Categoria,
                descripcion,
                recomendacion,
                idAlerta,
                info.Tipo,
                urgencia,
                certeza,
                eventoOriginal,
                titularOriginal,
                NormalizadorAlertasNws.NormalizarTexto(descOriginal),
                NormalizadorAlertasNws.NormalizarTexto(instOriginal),
                esAuto,
                falloTraduccion,
                zonaHorariaRef));
        }
        return ResultadoAlertas.Ok(alertas);
    }

    private static string FormatearOffsetNws(DateTimeOffset f)
    {
        var off = f.Offset;
        if (off == TimeSpan.Zero) return "UTC";
        var signo = off < TimeSpan.Zero ? "-" : "+";
        return $"UTC{signo}{off.Duration():hh\\:mm}";
    }

    private static string? Texto(JsonElement e, string campo) =>
        e.TryGetProperty(campo, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;

    private static DateTimeOffset? Fecha(JsonElement e, string campo) =>
        Texto(e, campo) is { } s && DateTimeOffset.TryParse(s, CultureInfo.InvariantCulture, out var d) ? d : null;
}

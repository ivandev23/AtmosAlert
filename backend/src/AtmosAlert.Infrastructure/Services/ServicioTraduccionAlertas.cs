using System.Security.Cryptography;
using System.Text;
using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Services;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;

namespace AtmosAlert.Infrastructure.Services;

/// <summary>
/// Normaliza texto oficial del NWS, traduce usando <see cref="ITraductorTexto"/> cacheado por id de alerta,
/// añade equivalencias de unidades y aplica el respaldo local si fallan los proveedores externos.
/// </summary>
public sealed class ServicioTraduccionAlertas(
    ITraductorTexto traductor,
    IMemoryCache cache,
    ILogger<ServicioTraduccionAlertas> log) : IServicioTraduccionAlertas
{
    public static readonly TimeSpan Ttl = TimeSpan.FromHours(12);
    private static readonly TimeSpan TtlFallback = TimeSpan.FromMinutes(10);

    public async Task<TextoTraducido> TraducirCampoAsync(
        string alertaId, string campo, string? textoOriginal, CancellationToken ct)
    {
        var normalizado = NormalizadorAlertasNws.NormalizarTexto(textoOriginal);
        if (string.IsNullOrWhiteSpace(normalizado))
            return new TextoTraducido("", EsAutomatica: false, Fallo: false);

        var idBase = string.IsNullOrWhiteSpace(alertaId) ? HashCorto(normalizado) : alertaId.Trim();
        var clave = $"nws-tr:{idBase}:{campo}:{HashCorto(normalizado)}";
        var claveFallback = $"nws-tr-fallback:{idBase}:{campo}:{HashCorto(normalizado)}";

        if (cache.TryGetValue(clave, out string? enCache) && !string.IsNullOrWhiteSpace(enCache))
            return new TextoTraducido(enCache, EsAutomatica: true, Fallo: false);
        if (cache.TryGetValue(claveFallback, out TextoTraducido? fallbackEnCache) && fallbackEnCache is not null)
            return fallbackEnCache;

        try
        {
            var traducido = await traductor.TraducirAsync(normalizado, ct);
            if (string.IsNullOrWhiteSpace(traducido))
                throw new InvalidOperationException("El proveedor de traducción devolvió una respuesta vacía.");

            var conUnidades = NormalizadorAlertasNws.ConvertirUnidades(traducido.Trim());
            cache.Set(clave, conUnidades, Ttl);
            return new TextoTraducido(conUnidades, EsAutomatica: true, Fallo: false);
        }
        catch (Exception ex) when (ex is not OperationCanceledException || !ct.IsCancellationRequested)
        {
            log.LogWarning(ex, "No se pudo traducir {Campo} de alerta {AlertaId}; se aplica el respaldo local", campo, idBase);
            var local = traductor.TraducirLocal(normalizado);
            var textoFallback = string.IsNullOrWhiteSpace(local) ? normalizado : local.Trim();
            var legible = NormalizadorAlertasNws.ConvertirUnidades(textoFallback);
            var fallo = string.Equals(textoFallback, normalizado.Trim(), StringComparison.Ordinal);
            var resultado = new TextoTraducido(legible, EsAutomatica: false, Fallo: fallo);
            cache.Set(claveFallback, resultado, TtlFallback);
            return resultado;
        }
    }

    private static string HashCorto(string texto)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(texto));
        return Convert.ToHexString(bytes.AsSpan(0, 6));
    }
}

using System.Security.Cryptography;
using System.Text;
using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Services;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;

namespace AtmosAlert.Infrastructure.Services;

/// <summary>
/// Normaliza texto oficial del NWS, traduce usando <see cref="ITraductorTexto"/> cacheado por id de alerta,
/// añade equivalencias de unidades y hace fallback al texto original en inglés si la traducción falla.
/// </summary>
public sealed class ServicioTraduccionAlertas(
    ITraductorTexto traductor,
    IMemoryCache cache,
    ILogger<ServicioTraduccionAlertas> log) : IServicioTraduccionAlertas
{
    public static readonly TimeSpan Ttl = TimeSpan.FromHours(12);

    public async Task<TextoTraducido> TraducirCampoAsync(
        string alertaId, string campo, string? textoOriginal, CancellationToken ct)
    {
        var normalizado = NormalizadorAlertasNws.NormalizarTexto(textoOriginal);
        if (string.IsNullOrWhiteSpace(normalizado))
            return new TextoTraducido("", EsAutomatica: false, Fallo: false);

        var idBase = string.IsNullOrWhiteSpace(alertaId) ? HashCorto(normalizado) : alertaId.Trim();
        var clave = $"nws-tr:{idBase}:{campo}:{HashCorto(normalizado)}";

        if (cache.TryGetValue(clave, out string? enCache) && !string.IsNullOrWhiteSpace(enCache))
            return new TextoTraducido(enCache, EsAutomatica: true, Fallo: false);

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
            log.LogWarning(ex, "No se pudo traducir {Campo} de alerta {AlertaId}; se muestra texto original", campo, idBase);
            var originalLegible = NormalizadorAlertasNws.ConvertirUnidades(normalizado);
            return new TextoTraducido(originalLegible, EsAutomatica: false, Fallo: true);
        }
    }

    private static string HashCorto(string texto)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(texto));
        return Convert.ToHexString(bytes.AsSpan(0, 6));
    }
}

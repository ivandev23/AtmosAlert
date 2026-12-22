using AtmosAlert.Application.Ports;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;

namespace AtmosAlert.Infrastructure.Security;

public sealed class RecuperacionOptions
{
    public const string Seccion = "Recuperacion";

    public int MaxSolicitudesPorEmail { get; set; } = 3;
    public int MaxSolicitudesPorIp { get; set; } = 5;
    public int VentanaSolicitudMinutos { get; set; } = 15;
    public int MaxIntentosResetPorEmail { get; set; } = 10;
    public int MaxIntentosResetPorIp { get; set; } = 15;
    public int VentanaResetMinutos { get; set; } = 15;
}

public sealed class LimitadorRecuperacionMemoria(
    IMemoryCache cache,
    TimeProvider reloj,
    IOptions<RecuperacionOptions> opciones) : ILimitadorRecuperacion
{
    private sealed class ContadorVentana
    {
        public int Conteo;
        public DateTimeOffset ExpiraEn;
    }

    private readonly object _candado = new();

    public ResultadoLimite VerificarSolicitud(string? emailNormalizado, string? ip)
    {
        var o = opciones.Value;
        var ventana = TimeSpan.FromMinutes(Math.Max(1, o.VentanaSolicitudMinutos));
        return VerificarPar(
            claveEmail: string.IsNullOrWhiteSpace(emailNormalizado) ? null : $"rec:sol:email:{emailNormalizado}",
            limiteEmail: o.MaxSolicitudesPorEmail,
            claveIp: string.IsNullOrWhiteSpace(ip) ? null : $"rec:sol:ip:{ip}",
            limiteIp: o.MaxSolicitudesPorIp,
            ventana: ventana);
    }

    public ResultadoLimite VerificarIntentoRestablecimiento(string? emailNormalizado, string? ip)
    {
        var o = opciones.Value;
        var ventana = TimeSpan.FromMinutes(Math.Max(1, o.VentanaResetMinutos));
        return VerificarPar(
            claveEmail: string.IsNullOrWhiteSpace(emailNormalizado) ? null : $"rec:rst:email:{emailNormalizado}",
            limiteEmail: o.MaxIntentosResetPorEmail,
            claveIp: string.IsNullOrWhiteSpace(ip) ? null : $"rec:rst:ip:{ip}",
            limiteIp: o.MaxIntentosResetPorIp,
            ventana: ventana);
    }

    private ResultadoLimite VerificarPar(
        string? claveEmail,
        int limiteEmail,
        string? claveIp,
        int limiteIp,
        TimeSpan ventana)
    {
        var ahora = reloj.GetUtcNow();
        lock (_candado)
        {
            var retryEmail = ReintentoSiExcede(claveEmail, limiteEmail, ahora);
            var retryIp = ReintentoSiExcede(claveIp, limiteIp, ahora);
            var maxRetry = Math.Max(retryEmail, retryIp);
            if (maxRetry > 0) return new(false, maxRetry);

            Incrementar(claveEmail, ahora, ventana);
            Incrementar(claveIp, ahora, ventana);
            return new(true);
        }
    }

    private int ReintentoSiExcede(string? clave, int limite, DateTimeOffset ahora)
    {
        if (clave is null || limite <= 0) return 0;
        if (!cache.TryGetValue<ContadorVentana>(clave, out var entrada) || entrada is null || entrada.ExpiraEn <= ahora)
            return 0;

        if (entrada.Conteo < limite) return 0;
        return Math.Max(1, (int)Math.Ceiling((entrada.ExpiraEn - ahora).TotalSeconds));
    }

    private void Incrementar(string? clave, DateTimeOffset ahora, TimeSpan ventana)
    {
        if (clave is null) return;
        if (!cache.TryGetValue<ContadorVentana>(clave, out var entrada) || entrada is null || entrada.ExpiraEn <= ahora)
        {
            entrada = new ContadorVentana { Conteo = 0, ExpiraEn = ahora.Add(ventana) };
        }

        entrada.Conteo += 1;
        // Expiración relativa para que TimeProvider simulados en pruebas no sean expulsados al instante por el reloj del sistema.
        cache.Set(clave, entrada, ventana);
    }
}

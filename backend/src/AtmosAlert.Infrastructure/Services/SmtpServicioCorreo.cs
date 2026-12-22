using System.Net;
using System.Net.Mail;
using AtmosAlert.Application.Ports;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace AtmosAlert.Infrastructure.Services;

public sealed class SmtpOpciones
{
    public const string Seccion = "Smtp";

    public string Host { get; set; } = "";
    public int Puerto { get; set; } = 587;
    public string Usuario { get; set; } = "";
    public string Clave { get; set; } = "";
    public string Remitente { get; set; } = "no-responder@atmosalert.local";
    public bool UsarSsl { get; set; } = true;
}

public sealed class SmtpServicioCorreo(
    IOptions<SmtpOpciones> opciones,
    IHostEnvironment entorno,
    ILogger<SmtpServicioCorreo> logger) : IServicioCorreo
{
    public async Task EnviarCodigoRecuperacionAsync(
        string emailDestino,
        string codigo,
        TimeSpan vigencia,
        CancellationToken ct)
    {
        var smtp = opciones.Value;
        var minutos = Math.Max(1, (int)Math.Round(vigencia.TotalMinutes));

        if (string.IsNullOrWhiteSpace(smtp.Host))
        {
            if (entorno.IsDevelopment())
            {
                // En desarrollo local sin servidor SMTP, exponemos el código en el log para poder probar el flujo.
                logger.LogInformation(
                    "Código de recuperación en desarrollo para {Email}: {Codigo} (válido {Minutos} min)",
                    emailDestino,
                    codigo,
                    minutos);
            }
            else
            {
                logger.LogWarning(
                    "Smtp:Host no está configurado; no se pudo enviar el correo de recuperación para {Email}.",
                    emailDestino);
            }
            return;
        }

        using var cliente = new SmtpClient(smtp.Host, smtp.Puerto)
        {
            EnableSsl = smtp.UsarSsl,
            Timeout = 10_000,
        };

        if (!string.IsNullOrWhiteSpace(smtp.Usuario))
            cliente.Credentials = new NetworkCredential(smtp.Usuario, smtp.Clave);

        using var mensaje = new MailMessage(smtp.Remitente, emailDestino)
        {
            Subject = "AtmosAlert · Código para restablecer tu contraseña",
            Body = $"""
                Recibimos una solicitud para restablecer la contraseña de tu cuenta en AtmosAlert.

                Tu código de verificación es: {codigo}

                Este código vence en {minutos} minutos y solo se puede usar una vez.
                Si no solicitaste este cambio, puedes ignorar este mensaje.
                """,
        };

        try
        {
            await cliente.SendMailAsync(mensaje, ct);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            // No relanzamos para no exponer diferencias de error/tiempo según si el correo existe o no.
            logger.LogError(ex, "Error al enviar correo de recuperación por SMTP para {Email}.", emailDestino);
        }
    }
}

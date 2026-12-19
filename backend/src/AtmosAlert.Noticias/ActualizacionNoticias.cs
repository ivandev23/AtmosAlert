using AtmosAlert.Application.Ports;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;

namespace AtmosAlert.Noticias;

public sealed class ActualizacionNoticias(IActualizadorNoticias catalogo, IConfiguration config) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var minutos = Math.Clamp(config.GetValue("Noticias:IntervaloMinutos", 60), 30, 60);
        using var reloj = new PeriodicTimer(TimeSpan.FromMinutes(minutos));
        do
        {
            await catalogo.ActualizarAsync(stoppingToken);
        }
        while (await reloj.WaitForNextTickAsync(stoppingToken));
    }
}

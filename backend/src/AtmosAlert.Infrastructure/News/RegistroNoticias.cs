using AtmosAlert.Application.Ports;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace AtmosAlert.Infrastructure.News;

internal static class RegistroNoticias
{
    public static void AddNoticias(this IServiceCollection servicios, IConfiguration config)
    {
        var opciones = config.GetSection("Noticias").Get<OpcionesNoticias>() ?? new();
        servicios.AddHttpClient("NoticiasRss", c =>
        {
            c.Timeout = TimeSpan.FromSeconds(8);
            c.DefaultRequestHeaders.UserAgent.ParseAdd("AtmosAlert/1.0");
        });
        // Los enlaces proceden de terceros. No se permite que redirijan a otros destinos.
        servicios.AddHttpClient("Articulos", c =>
        {
            c.Timeout = TimeSpan.FromSeconds(4);
            c.MaxResponseContentBufferSize = 2_000_000;
        }).ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler { AllowAutoRedirect = false });

        servicios.AddSingleton(sp =>
        {
            var clientes = sp.GetRequiredService<IHttpClientFactory>();
            var reloj = sp.GetRequiredService<TimeProvider>();
            var proveedores = new List<INoticiasProvider>();
            if (opciones.Fuentes.Length > 0)
                proveedores.Add(new RssNoticiasProvider(clientes.CreateClient("NoticiasRss"), opciones.Fuentes,
                    sp.GetRequiredService<ILogger<RssNoticiasProvider>>()));
            if (opciones.UsarGNews && config["Noticias:GNewsKey"] is { Length: > 0 } clave)
                proveedores.Add(new GNewsProvider(clientes.CreateClient("Articulos"), clave, opciones.Consulta));

            var metadatos = new MetadatosNoticias(clientes.CreateClient("Articulos"), opciones.Dominios);
            var origen = new RecolectorNoticias(proveedores, opciones, metadatos, reloj,
                sp.GetRequiredService<ILogger<RecolectorNoticias>>());
            return new CachedNoticiasProvider(origen, reloj, opciones.Dias,
                sp.GetRequiredService<ILogger<CachedNoticiasProvider>>());
        });
        servicios.AddSingleton<INoticiasProvider>(sp => sp.GetRequiredService<CachedNoticiasProvider>());
        servicios.AddSingleton<IActualizadorNoticias>(sp => sp.GetRequiredService<CachedNoticiasProvider>());
    }
}

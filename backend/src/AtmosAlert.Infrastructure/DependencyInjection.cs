using System.Net;
using System.Net.Sockets;
using AtmosAlert.Application.Ports;
using AtmosAlert.Infrastructure.Images;
using AtmosAlert.Infrastructure.News;
using AtmosAlert.Infrastructure.Persistence;
using AtmosAlert.Infrastructure.Security;
using AtmosAlert.Infrastructure.Services;
using AtmosAlert.Infrastructure.Weather;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace AtmosAlert.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration config)
    {
        services.AddDbContext<AtmosAlertDbContext>(o =>
            o.UseNpgsql(config.GetConnectionString("Default")));
        services.AddScoped<ILugarFavoritoRepository, LugarFavoritoRepository>();
        services.AddScoped<IFotoPerfilRepository, FotoPerfilRepository>();
        services.AddScoped<IUsuarioRepository, UsuarioRepository>();
        services.AddSingleton<IProcesadorImagen, ProcesadorImagenSkia>();

        // Seguridad: la clave JWT solo viene de configuración (Jwt__Key). Si falta, la API no arranca.
        services.AddOptions<JwtOptions>()
            .Bind(config.GetSection(JwtOptions.Seccion))
            .Validate(o => o.Key.Length >= 32, "Jwt:Key es obligatoria y debe tener al menos 32 caracteres (variable de entorno Jwt__Key).")
            .Validate(o => o.ExpiraMinutos > 0, "Jwt:ExpiraMinutos debe ser mayor que 0.")
            .ValidateOnStart();
        services.AddSingleton<IPasswordHasher, IdentityPasswordHasher>();
        services.AddScoped<ITokenService, JwtTokenService>();

        services.AddMemoryCache();

        var endpointTraduccion = config["Traduccion:Endpoint"];
        services.AddHttpClient("TraductorNws", c => c.Timeout = TimeSpan.FromSeconds(10))
            .ConRedExternaPreferenciaIpv4();
        services.AddSingleton<ITraductorTexto>(sp => new TraductorNwsTextoProvider(
            sp.GetRequiredService<IHttpClientFactory>().CreateClient("TraductorNws"),
            endpointTraduccion));
        services.AddScoped<IServicioTraduccionAlertas, ServicioTraduccionAlertas>();

        services.AddHttpClient<NwsAlertProvider>(c =>
        {
            c.BaseAddress = new Uri("https://api.weather.gov/");
            c.Timeout = TimeSpan.FromSeconds(12);
            c.DefaultRequestHeaders.UserAgent.ParseAdd(config["Nws:UserAgent"] ?? "AtmosAlert/0.1");
        }).ConRedExternaPreferenciaIpv4();

        services.AddHttpClient<OpenMeteoProvider>(c =>
        {
            c.BaseAddress = new Uri("https://api.open-meteo.com/");
            c.Timeout = TimeSpan.FromSeconds(8);
        }).ConRedExternaPreferenciaIpv4();

        services.AddHttpClient<OpenMeteoWindProvider>(c =>
        {
            c.BaseAddress = new Uri("https://api.open-meteo.com/");
            c.Timeout = TimeSpan.FromSeconds(8);
        }).ConRedExternaPreferenciaIpv4();

        services.AddHttpClient<OpenMeteoGeocodingProvider>(c =>
        {
            c.BaseAddress = new Uri("https://geocoding-api.open-meteo.com/");
            c.Timeout = TimeSpan.FromSeconds(8);
        }).ConRedExternaPreferenciaIpv4();

        services.AddHttpClient<OpenMeteoRainMapProvider>(c =>
        {
            c.BaseAddress = new Uri("https://api.open-meteo.com/");
            c.Timeout = TimeSpan.FromSeconds(8);
        }).ConRedExternaPreferenciaIpv4();

        services.AddHttpClient<GdacsCycloneProvider>(c =>
        {
            c.BaseAddress = new Uri("https://www.gdacs.org/");
            c.Timeout = TimeSpan.FromSeconds(60);
            c.DefaultRequestHeaders.UserAgent.ParseAdd(config["Nws:UserAgent"] ?? "AtmosAlert/0.1");
        }).ConRedExternaPreferenciaIpv4();

        services.AddHttpClient<AviationWeatherMetarProvider>(c =>
        {
            c.BaseAddress = new Uri("https://aviationweather.gov/");
            c.Timeout = TimeSpan.FromSeconds(4);
            c.DefaultRequestHeaders.UserAgent.ParseAdd(config["Nws:UserAgent"] ?? "AtmosAlert/0.1");
        }).ConRedExternaPreferenciaIpv4();

        services.AddHttpClient<NominatimReverseGeocodingProvider>(c => ConfigurarNominatim(c, config))
            .ConRedExternaPreferenciaIpv4();
        services.AddHttpClient<NominatimGeocodingProvider>(c => ConfigurarNominatim(c, config))
            .ConRedExternaPreferenciaIpv4();

        services.AddScoped<IAlertProvider>(sp => new CachedAlertProvider(
            sp.GetRequiredService<NwsAlertProvider>(), sp.GetRequiredService<IMemoryCache>()));
        services.AddScoped<IWeatherProvider>(sp => new CachedWeatherProvider(
            sp.GetRequiredService<OpenMeteoProvider>(), sp.GetRequiredService<IMemoryCache>()));
        services.AddScoped<IWindProvider>(sp => new CachedWindProvider(
            sp.GetRequiredService<OpenMeteoWindProvider>(), sp.GetRequiredService<IMemoryCache>()));
        services.AddScoped<IGeocodingProvider>(sp => new CachedGeocodingProvider(
            new CompositeGeocodingProvider(
                sp.GetRequiredService<OpenMeteoGeocodingProvider>(),
                sp.GetRequiredService<NominatimGeocodingProvider>()),
            sp.GetRequiredService<IMemoryCache>()));
        services.AddScoped<IRainMapProvider>(sp => new CachedRainMapProvider(
            sp.GetRequiredService<OpenMeteoRainMapProvider>(), sp.GetRequiredService<IMemoryCache>()));
        services.AddScoped<IReverseGeocodingProvider>(sp => new CachedReverseGeocodingProvider(
            sp.GetRequiredService<NominatimReverseGeocodingProvider>(), sp.GetRequiredService<IMemoryCache>()));
        services.AddScoped<ICycloneProvider>(sp => new CachedCycloneProvider(
            sp.GetRequiredService<GdacsCycloneProvider>(), sp.GetRequiredService<IMemoryCache>()));
        services.AddScoped<IObservationProvider>(sp => new CachedObservationProvider(
            sp.GetRequiredService<AviationWeatherMetarProvider>(), sp.GetRequiredService<IMemoryCache>()));

        services.AddHttpClient("NoticiasRss", c =>
        {
            c.Timeout = TimeSpan.FromSeconds(8);
            c.DefaultRequestHeaders.UserAgent.ParseAdd(config["Nws:UserAgent"] ?? "AtmosAlert/0.1");
        }).ConRedExternaPreferenciaIpv4();
        services.AddSingleton<INoticiasProvider>(sp =>
        {
            var http = sp.GetRequiredService<IHttpClientFactory>().CreateClient("NoticiasRss");
            var log = sp.GetRequiredService<ILogger<RssNoticiasProvider>>();
            return new CachedNoticiasProvider(new RssNoticiasProvider(http, RssNoticiasProvider.FuentesPorDefecto, log));
        });

        return services;
    }

    private static void ConfigurarNominatim(HttpClient c, IConfiguration config)
    {
        c.BaseAddress = new Uri("https://nominatim.openstreetmap.org/");
        c.Timeout = TimeSpan.FromSeconds(5);
        c.DefaultRequestHeaders.UserAgent.ParseAdd(config["Nws:UserAgent"] ?? "AtmosAlert/0.1");
    }

    private static IHttpClientBuilder ConRedExternaPreferenciaIpv4(this IHttpClientBuilder builder) =>
        builder.ConfigurePrimaryHttpMessageHandler(() => new SocketsHttpHandler
        {
            AutomaticDecompression = DecompressionMethods.GZip | DecompressionMethods.Deflate,
            ConnectTimeout = TimeSpan.FromSeconds(5),
            PooledConnectionLifetime = TimeSpan.FromMinutes(2),
            // En redes donde IPv6 queda sin ruta, DNS AAAA bloquea el TLS handshake; priorizamos IPv4 si existe.
            ConnectCallback = async (context, ct) =>
            {
                IPAddress[] direcciones = [];
                try
                {
                    direcciones = await Dns.GetHostAddressesAsync(
                        context.DnsEndPoint.Host, AddressFamily.InterNetwork, ct);
                }
                catch (SocketException)
                {
                    // Se intenta resolución estándar abajo si no hay respuesta IPv4.
                }

                var socket = direcciones.Length > 0
                    ? new Socket(AddressFamily.InterNetwork, SocketType.Stream, ProtocolType.Tcp) { NoDelay = true }
                    : new Socket(SocketType.Stream, ProtocolType.Tcp) { NoDelay = true };
                try
                {
                    if (direcciones.Length > 0)
                        await socket.ConnectAsync(direcciones, context.DnsEndPoint.Port, ct);
                    else
                        await socket.ConnectAsync(context.DnsEndPoint, ct);
                    return new NetworkStream(socket, ownsSocket: true);
                }
                catch
                {
                    socket.Dispose();
                    throw;
                }
            },
        });
}

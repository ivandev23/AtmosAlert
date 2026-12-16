using AtmosAlert.Application.Ports;
using AtmosAlert.Infrastructure.Images;
using AtmosAlert.Infrastructure.Persistence;
using AtmosAlert.Infrastructure.Security;
using AtmosAlert.Infrastructure.Services;
using AtmosAlert.Infrastructure.Weather;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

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
        services.AddHttpClient("TraductorNws", c => c.Timeout = TimeSpan.FromSeconds(5));
        services.AddSingleton<ITraductorTexto>(sp => new TraductorNwsTextoProvider(
            sp.GetRequiredService<IHttpClientFactory>().CreateClient("TraductorNws"),
            endpointTraduccion));
        services.AddScoped<IServicioTraduccionAlertas, ServicioTraduccionAlertas>();

        services.AddHttpClient<NwsAlertProvider>(c =>
        {
            c.BaseAddress = new Uri("https://api.weather.gov/");
            c.Timeout = TimeSpan.FromSeconds(8);
            c.DefaultRequestHeaders.UserAgent.ParseAdd(config["Nws:UserAgent"] ?? "AtmosAlert/0.1");
        });
        services.AddHttpClient<OpenMeteoProvider>(c =>
        {
            c.BaseAddress = new Uri("https://api.open-meteo.com/");
            c.Timeout = TimeSpan.FromSeconds(8);
        });

        services.AddHttpClient<OpenMeteoWindProvider>(c =>
        {
            c.BaseAddress = new Uri("https://api.open-meteo.com/");
            c.Timeout = TimeSpan.FromSeconds(8);
        });

        services.AddHttpClient<OpenMeteoGeocodingProvider>(c =>
        {
            c.BaseAddress = new Uri("https://geocoding-api.open-meteo.com/");
            c.Timeout = TimeSpan.FromSeconds(8);
        });

        services.AddHttpClient<OpenMeteoRainMapProvider>(c =>
        {
            c.BaseAddress = new Uri("https://api.open-meteo.com/");
            c.Timeout = TimeSpan.FromSeconds(8);
        });

        services.AddHttpClient<GdacsCycloneProvider>(c =>
        {
            c.BaseAddress = new Uri("https://www.gdacs.org/");
            c.Timeout = TimeSpan.FromSeconds(25);
            c.DefaultRequestHeaders.UserAgent.ParseAdd(config["Nws:UserAgent"] ?? "AtmosAlert/0.1");
        })
        .ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler
        {
            AutomaticDecompression = System.Net.DecompressionMethods.GZip | System.Net.DecompressionMethods.Deflate,
        });

        services.AddHttpClient<AviationWeatherMetarProvider>(c =>
        {
            c.BaseAddress = new Uri("https://aviationweather.gov/");
            c.Timeout = TimeSpan.FromSeconds(4);
            c.DefaultRequestHeaders.UserAgent.ParseAdd(config["Nws:UserAgent"] ?? "AtmosAlert/0.1");
        });

        services.AddHttpClient<NominatimReverseGeocodingProvider>(c => ConfigurarNominatim(c, config));
        services.AddHttpClient<NominatimGeocodingProvider>(c => ConfigurarNominatim(c, config));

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

        return services;
    }

    private static void ConfigurarNominatim(HttpClient c, IConfiguration config)
    {
        c.BaseAddress = new Uri("https://nominatim.openstreetmap.org/");
        c.Timeout = TimeSpan.FromSeconds(5);
        c.DefaultRequestHeaders.UserAgent.ParseAdd(config["Nws:UserAgent"] ?? "AtmosAlert/0.1");
    }
}

using AtmosAlert.Application.Ports;
using AtmosAlert.Infrastructure.Persistence;
using AtmosAlert.Infrastructure.Weather;
using Microsoft.EntityFrameworkCore;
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

        services.AddHttpClient<IAlertProvider, NwsAlertProvider>(c =>
        {
            c.BaseAddress = new Uri("https://api.weather.gov/");
            c.DefaultRequestHeaders.UserAgent.ParseAdd(config["Nws:UserAgent"] ?? "AtmosAlert/0.1");
        });
        services.AddHttpClient<IWeatherProvider, OpenMeteoProvider>(c =>
            c.BaseAddress = new Uri("https://api.open-meteo.com/"));

        return services;
    }
}

using System.Globalization;
using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Entities;
using AtmosAlert.Domain.ValueObjects;
using Microsoft.Extensions.Caching.Memory;

namespace AtmosAlert.Infrastructure.Weather;

/// <summary>Caché en memoria del pronóstico (10 min). Los fallos no se guardan.</summary>
public sealed class CachedWeatherProvider(IWeatherProvider inner, IMemoryCache cache) : IWeatherProvider
{
    public static readonly TimeSpan Ttl = TimeSpan.FromMinutes(10);

    public Task<Pronostico> GetForecastAsync(GeoPoint point, int dias, CancellationToken ct) =>
        cache.GetOrCreateAsync($"pronostico:{Key(point)}:{dias}", entry =>
        {
            entry.AbsoluteExpirationRelativeToNow = Ttl;
            return inner.GetForecastAsync(point, dias, ct);
        })!;

    internal static string Key(GeoPoint p) =>
        $"{Math.Round(p.Latitud, 2).ToString(CultureInfo.InvariantCulture)},{Math.Round(p.Longitud, 2).ToString(CultureInfo.InvariantCulture)}";
}

/// <summary>Caché en memoria de alertas (1 min). Los fallos no se guardan.</summary>
public sealed class CachedAlertProvider(IAlertProvider inner, IMemoryCache cache) : IAlertProvider
{
    public static readonly TimeSpan Ttl = TimeSpan.FromMinutes(1);

    public Task<ResultadoAlertas> GetActiveAsync(GeoPoint point, CancellationToken ct) =>
        cache.GetOrCreateAsync($"alertas:{CachedWeatherProvider.Key(point)}", entry =>
        {
            entry.AbsoluteExpirationRelativeToNow = Ttl;
            return inner.GetActiveAsync(point, ct);
        })!;
}

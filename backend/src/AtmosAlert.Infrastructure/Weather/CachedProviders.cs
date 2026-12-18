using System.Collections.Concurrent;
using System.Globalization;
using System.Runtime.CompilerServices;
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

/// <summary>Caché en memoria de alertas (1 min por punto, 3 min globales). Los fallos no se guardan.</summary>
public sealed class CachedAlertProvider(IAlertProvider inner, IMemoryCache cache) : IAlertProvider
{
    public static readonly TimeSpan Ttl = TimeSpan.FromMinutes(1);
    public static readonly TimeSpan TtlDestacadas = TimeSpan.FromMinutes(3);
    private readonly ConcurrentDictionary<string, Lazy<Task<ResultadoAlertas>>> _destacadasEnVuelo = new();

    public Task<ResultadoAlertas> GetActiveAsync(GeoPoint point, CancellationToken ct) =>
        cache.GetOrCreateAsync($"alertas:{CachedWeatherProvider.Key(point)}", entry =>
        {
            entry.AbsoluteExpirationRelativeToNow = Ttl;
            return inner.GetActiveAsync(point, ct);
        })!;

    public async Task<ResultadoAlertas> GetDestacadasAsync(int maximo, CancellationToken ct)
    {
        var clave = $"alertas:destacadas:{maximo}";
        if (cache.TryGetValue(clave, out ResultadoAlertas? enCache) && enCache is not null)
            return enCache;

        // Evita múltiples consultas simultáneas a weather.gov mientras se arma la lista global.
        var lazy = _destacadasEnVuelo.GetOrAdd(clave, _ => new Lazy<Task<ResultadoAlertas>>(async () =>
        {
            var res = await inner.GetDestacadasAsync(maximo, CancellationToken.None);
            if (res.Estado != EstadoAlertas.NoDisponible)
                cache.Set(clave, res, TtlDestacadas);
            return res;
        }));

        try
        {
            return await lazy.Value.WaitAsync(ct);
        }
        finally
        {
            _destacadasEnVuelo.TryRemove(new KeyValuePair<string, Lazy<Task<ResultadoAlertas>>>(clave, lazy));
        }
    }
}

/// <summary>
/// Caché en memoria del viento por punto (10 min). Solo se piden al proveedor, en una
/// sola petición, los puntos que no están en caché. Los fallos no se guardan.
/// </summary>
public sealed class CachedWindProvider(IWindProvider inner, IMemoryCache cache) : IWindProvider
{
    public static readonly TimeSpan Ttl = TimeSpan.FromMinutes(10);

    public async Task<IReadOnlyList<VientoPunto>> GetCurrentWindAsync(IReadOnlyList<GeoPoint> puntos, CancellationToken ct)
    {
        var encontrados = new Dictionary<GeoPoint, VientoPunto>();
        var faltan = new List<GeoPoint>();
        foreach (var p in puntos)
        {
            if (cache.TryGetValue(Key(p), out VientoPunto? v) && v is not null) encontrados[p] = v;
            else faltan.Add(p);
        }

        if (faltan.Count > 0)
        {
            foreach (var v in await inner.GetCurrentWindAsync(faltan, ct))
            {
                cache.Set(Key(v.Punto), v, Ttl);
                encontrados[v.Punto] = v;
            }
        }

        return puntos.Where(encontrados.ContainsKey).Select(p => encontrados[p]).ToList();
    }

    private static string Key(GeoPoint p) =>
        $"viento:{p.Latitud.ToString("0.####", CultureInfo.InvariantCulture)},{p.Longitud.ToString("0.####", CultureInfo.InvariantCulture)}";
}

/// <summary>
/// Caché en memoria de lluvia por punto del mapa (10 min). Solo se piden al proveedor, en una
/// sola petición, los puntos que no están en caché. Los fallos no se guardan.
/// </summary>
public sealed class CachedRainMapProvider(IRainMapProvider inner, IMemoryCache cache) : IRainMapProvider
{
    public static readonly TimeSpan Ttl = TimeSpan.FromMinutes(10);

    public async Task<IReadOnlyList<LluviaPunto>> GetCurrentRainAsync(
        IReadOnlyList<GeoPoint> puntos, CancellationToken ct)
    {
        var encontrados = new Dictionary<GeoPoint, LluviaPunto>();
        var faltan = new List<GeoPoint>();
        foreach (var p in puntos)
        {
            if (cache.TryGetValue(Key(p), out LluviaPunto? v) && v is not null) encontrados[p] = v;
            else faltan.Add(p);
        }

        if (faltan.Count > 0)
        {
            foreach (var v in await inner.GetCurrentRainAsync(faltan, ct))
            {
                cache.Set(Key(v.Punto), v, Ttl);
                encontrados[v.Punto] = v;
            }
        }

        return puntos.Where(encontrados.ContainsKey).Select(p => encontrados[p]).ToList();
    }

    private static string Key(GeoPoint p) =>
        $"lluvia-mapa:{p.Latitud.ToString("0.####", CultureInfo.InvariantCulture)},{p.Longitud.ToString("0.####", CultureInfo.InvariantCulture)}";
}

/// <summary>Caché en memoria de geocodificación inversa (24 h). Los fallos no se guardan.</summary>
public sealed class CachedReverseGeocodingProvider(IReverseGeocodingProvider inner, IMemoryCache cache)
    : IReverseGeocodingProvider
{
    public static readonly TimeSpan Ttl = TimeSpan.FromHours(24);

    public Task<LugarReverso?> BuscarPorCoordenadasAsync(GeoPoint punto, CancellationToken ct) =>
        cache.GetOrCreateAsync($"reverso:{Key(punto)}", entry =>
        {
            entry.AbsoluteExpirationRelativeToNow = Ttl;
            return inner.BuscarPorCoordenadasAsync(punto, ct);
        });

    private static string Key(GeoPoint p) =>
        $"{Math.Round(p.Latitud, 3).ToString(CultureInfo.InvariantCulture)},{Math.Round(p.Longitud, 3).ToString(CultureInfo.InvariantCulture)}";
}

/// <summary>Caché en memoria de ciclones (10 min por franja de 10 min) con coalescencia de peticiones. Los fallos no se guardan.</summary>
public sealed class CachedCycloneProvider(ICycloneProvider inner, IMemoryCache cache) : ICycloneProvider
{
    public static readonly TimeSpan Ttl = TimeSpan.FromMinutes(10);

    private static readonly ConditionalWeakTable<
        IMemoryCache,
        ConcurrentDictionary<string, Task<IReadOnlyList<CiclonTropical>>>> VuelosPorCache = new();

    public Task<IReadOnlyList<CiclonTropical>> GetRecientesAsync(DateTimeOffset ahora, CancellationToken ct)
    {
        var franja = ahora.ToUnixTimeSeconds() / (long)Ttl.TotalSeconds;
        var clave = $"ciclones:{franja}";
        if (cache.TryGetValue(clave, out IReadOnlyList<CiclonTropical>? enCache) && enCache is not null)
            return Task.FromResult(enCache);

        var vuelos = VuelosPorCache.GetOrCreateValue(cache);
        // Unifica peticiones concurrentes para no saturar el ancho de banda limitado de GDACS.
        var enVuelo = vuelos.GetOrAdd(clave, _ => CargarYGuardarAsync(vuelos, clave, ahora));
        return enVuelo.WaitAsync(ct);
    }

    private async Task<IReadOnlyList<CiclonTropical>> CargarYGuardarAsync(
        ConcurrentDictionary<string, Task<IReadOnlyList<CiclonTropical>>> vuelos,
        string clave,
        DateTimeOffset ahora)
    {
        try
        {
            using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(65));
            var res = await inner.GetRecientesAsync(ahora, cts.Token);
            cache.Set(clave, res, Ttl);
            return res;
        }
        finally
        {
            vuelos.TryRemove(clave, out _);
        }
    }
}

/// <summary>Caché en memoria de búsqueda de lugares (24 h). Los fallos no se guardan.</summary>
public sealed class CachedGeocodingProvider(IGeocodingProvider inner, IMemoryCache cache) : IGeocodingProvider
{
    public static readonly TimeSpan Ttl = TimeSpan.FromHours(24);

    public Task<IReadOnlyList<LugarEncontrado>> BuscarAsync(
        string consulta, string? codigoPais, int limite, CancellationToken ct)
    {
        var q = consulta.Trim().ToLowerInvariant();
        var pais = string.IsNullOrWhiteSpace(codigoPais) ? "*" : codigoPais.Trim().ToUpperInvariant();
        return cache.GetOrCreateAsync($"lugares:{q}:{pais}:{limite}", entry =>
        {
            entry.AbsoluteExpirationRelativeToNow = Ttl;
            return inner.BuscarAsync(consulta, codigoPais, limite, ct);
        })!;
    }
}

/// <summary>Caché en memoria de observación real METAR (5 min). Los fallos no se guardan.</summary>
public sealed class CachedObservationProvider(IObservationProvider inner, IMemoryCache cache) : IObservationProvider
{
    public static readonly TimeSpan Ttl = TimeSpan.FromMinutes(5);

    public async Task<ResultadoObservacion> GetNearestAsync(GeoPoint point, CancellationToken ct)
    {
        var clave = $"obs:{CachedWeatherProvider.Key(point)}";
        if (cache.TryGetValue(clave, out ResultadoObservacion? cached) && cached is not null)
            return cached;

        var resultado = await inner.GetNearestAsync(point, ct);
        cache.Set(clave, resultado, Ttl);
        return resultado;
    }
}

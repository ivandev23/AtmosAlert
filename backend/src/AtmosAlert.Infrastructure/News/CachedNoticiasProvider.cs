using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Entities;

namespace AtmosAlert.Infrastructure.News;

/// <summary>
/// Caché en memoria del catálogo de noticias (10 min). Si las fuentes externas fallan tras vencer la
/// caché, sirve la última lista válida marcada con <see cref="EstadoNoticias.CacheRespaldo"/>.
/// </summary>
public sealed class CachedNoticiasProvider(INoticiasProvider inner, TimeProvider? reloj = null) : INoticiasProvider
{
    public static readonly TimeSpan Ttl = TimeSpan.FromMinutes(10);

    private readonly TimeProvider _reloj = reloj ?? TimeProvider.System;
    private readonly SemaphoreSlim _lock = new(1, 1);
    private DateTimeOffset _expiraEn = DateTimeOffset.MinValue;
    private IReadOnlyList<NoticiaClima>? _ultimoValido;

    public async Task<CatalogoNoticias> ObtenerCatalogoAsync(CancellationToken ct)
    {
        var ahora = _reloj.GetUtcNow();
        if (_ultimoValido is not null && ahora < _expiraEn)
            return new CatalogoNoticias(EstadoNoticias.Ok, _ultimoValido);

        await _lock.WaitAsync(ct);
        try
        {
            ahora = _reloj.GetUtcNow();
            if (_ultimoValido is not null && ahora < _expiraEn)
                return new CatalogoNoticias(EstadoNoticias.Ok, _ultimoValido);

            try
            {
                var fresco = await inner.ObtenerCatalogoAsync(ct);
                if (fresco.Estado == EstadoNoticias.Ok && fresco.Noticias.Count > 0)
                {
                    _ultimoValido = fresco.Noticias;
                    _expiraEn = _reloj.GetUtcNow().Add(Ttl);
                    return fresco;
                }

                if (_ultimoValido is not null)
                    return new CatalogoNoticias(EstadoNoticias.CacheRespaldo, _ultimoValido);

                return fresco;
            }
            catch (Exception) when (_ultimoValido is not null && !ct.IsCancellationRequested)
            {
                return new CatalogoNoticias(EstadoNoticias.CacheRespaldo, _ultimoValido);
            }
        }
        finally
        {
            _lock.Release();
        }
    }
}

using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Entities;
using AtmosAlert.Domain.Services;

namespace AtmosAlert.Application.UseCases;

public sealed record LimiteFavoritoVista(
    string Actividad,
    double LluviaMaximaPct,
    double VientoMaximoKmh,
    double TemperaturaMinimaC,
    double TemperaturaMaximaC,
    double UvMaximo);

public sealed record FavoritoVista(
    Guid Id,
    string Nombre,
    double Latitud,
    double Longitud,
    IReadOnlyList<LimiteFavoritoVista> Actividades);

public sealed record ListaFavoritosVista(int Maximo, IReadOnlyList<FavoritoVista> Favoritos);

public enum EstadoFavorito { Ok, Invalido, NoEncontrado, MaximoAlcanzado, UsuarioInexistente }

public sealed record ResultadoFavorito(
    EstadoFavorito Estado,
    FavoritoVista? Favorito = null,
    Dictionary<string, string[]>? Errores = null);

public sealed record ConfiguracionFavoritos(int MaximoPorUsuario = 10);

public sealed class GestionarFavoritos(
    ILugarFavoritoRepository favoritos,
    TimeProvider reloj,
    ConfiguracionFavoritos config)
{
    public int Maximo => config.MaximoPorUsuario;

    public async Task<ListaFavoritosVista> ListarAsync(Guid usuarioId, CancellationToken ct)
    {
        var lista = await favoritos.ListarAsync(usuarioId, ct);
        return new(Maximo, lista.Select(A).ToList());
    }

    public async Task<FavoritoVista?> ObtenerAsync(Guid usuarioId, Guid id, CancellationToken ct) =>
        await favoritos.ObtenerAsync(usuarioId, id, ct) is { } l ? A(l) : null;

    public async Task<ResultadoFavorito> CrearAsync(
        Guid usuarioId,
        string? nombre,
        double? latitud,
        double? longitud,
        IReadOnlyList<ActividadEntrada>? actividades,
        CancellationToken ct)
    {
        var (validado, errores) = ValidacionFavorito.Validar(nombre, latitud, longitud, actividades);
        if (validado is null) return new(EstadoFavorito.Invalido, Errores: errores);

        var lugar = new LugarFavorito
        {
            Id = Guid.CreateVersion7(),
            UsuarioId = usuarioId,
            Nombre = validado.Nombre,
            Latitud = validado.Latitud,
            Longitud = validado.Longitud,
            CreadoEn = reloj.GetUtcNow(),
            Limites = validado.Limites.ToList(),
        };

        return await favoritos.AgregarAsync(lugar, Maximo, ct) switch
        {
            ResultadoAlta.Creado => new(EstadoFavorito.Ok, A(lugar)),
            ResultadoAlta.MaximoAlcanzado => new(EstadoFavorito.MaximoAlcanzado),
            _ => new(EstadoFavorito.UsuarioInexistente),
        };
    }

    public async Task<ResultadoFavorito> EditarAsync(
        Guid usuarioId,
        Guid id,
        string? nombre,
        double? latitud,
        double? longitud,
        IReadOnlyList<ActividadEntrada>? actividades,
        CancellationToken ct)
    {
        var (validado, errores) = ValidacionFavorito.Validar(nombre, latitud, longitud, actividades);
        if (validado is null) return new(EstadoFavorito.Invalido, Errores: errores);

        var lugar = new LugarFavorito
        {
            Id = id,
            UsuarioId = usuarioId,
            Nombre = validado.Nombre,
            Latitud = validado.Latitud,
            Longitud = validado.Longitud,
            Limites = validado.Limites.ToList(),
        };

        return await favoritos.ActualizarAsync(lugar, ct)
            ? new(EstadoFavorito.Ok, A(lugar))
            : new(EstadoFavorito.NoEncontrado);
    }

    public Task<bool> EliminarAsync(Guid usuarioId, Guid id, CancellationToken ct) =>
        favoritos.EliminarAsync(usuarioId, id, ct);

    private static FavoritoVista A(LugarFavorito l) => new(
        l.Id,
        l.Nombre,
        l.Latitud,
        l.Longitud,
        l.Limites
            .OrderBy(x => x.Actividad)
            .Select(x => new LimiteFavoritoVista(
                x.Actividad.ToString().ToLowerInvariant(),
                x.LluviaMaximaPct,
                x.VientoMaximoKmh,
                x.TemperaturaMinimaC,
                x.TemperaturaMaximaC,
                x.UvMaximo))
            .ToList());
}

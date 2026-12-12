using AtmosAlert.Domain.Entities;
using AtmosAlert.Domain.ValueObjects;
using Microsoft.EntityFrameworkCore;

namespace AtmosAlert.Tests.Integracion;

[Collection("api")]
public class EsquemaTests(ApiFixture api)
{
    private static Usuario UsuarioDePrueba() => Usuario.Crear(ApiFixture.EmailNuevo(), "hash", DateTimeOffset.UtcNow);

    private static LugarFavorito Lugar(Guid usuarioId, params Actividad[] actividades) => new()
    {
        Id = Guid.CreateVersion7(),
        UsuarioId = usuarioId,
        Nombre = "Parque",
        CreadoEn = DateTimeOffset.UtcNow,
        Limites = [.. actividades.Select(a => LimiteFavorito.De(a, LimitesPorActividad.Para(a)))],
    };

    [Fact]
    public async Task Usuario_nuevo_usa_celsius_y_no_tiene_nombre()
    {
        var u = UsuarioDePrueba();
        var leido = await api.ConBaseAsync(async db =>
        {
            db.Add(u);
            await db.SaveChangesAsync();
            return await db.Usuarios.AsNoTracking().SingleAsync(x => x.Id == u.Id);
        });
        Assert.Equal(UnidadTemperatura.C, leido.UnidadTemperatura);
        Assert.Null(leido.Nombre);
    }

    [Fact]
    public async Task Borrar_usuario_elimina_foto_favoritos_y_limites()
    {
        var u = UsuarioDePrueba();
        var lugar = Lugar(u.Id, Actividad.Correr, Actividad.Playa);
        await api.ConBaseAsync(async db =>
        {
            db.AddRange(u, lugar, new FotoPerfil { UsuarioId = u.Id, Contenido = [1], ActualizadaEn = DateTimeOffset.UtcNow });
            return await db.SaveChangesAsync();
        });
        Assert.Equal(2, await api.ConBaseAsync(db => db.LimitesFavorito.CountAsync(l => l.LugarFavoritoId == lugar.Id)));

        await api.ConBaseAsync(db => db.Usuarios.Where(x => x.Id == u.Id).ExecuteDeleteAsync());

        Assert.False(await api.ConBaseAsync(db => db.FotosPerfil.AnyAsync(f => f.UsuarioId == u.Id)));
        Assert.False(await api.ConBaseAsync(db => db.LugaresFavoritos.AnyAsync(l => l.UsuarioId == u.Id)));
        Assert.False(await api.ConBaseAsync(db => db.LimitesFavorito.AnyAsync(l => l.LugarFavoritoId == lugar.Id)));
    }

    [Fact]
    public async Task La_base_rechaza_dos_limites_de_la_misma_actividad()
    {
        var u = UsuarioDePrueba();
        var lugar = Lugar(u.Id, Actividad.Correr);
        await api.ConBaseAsync(async db =>
        {
            db.AddRange(u, lugar);
            return await db.SaveChangesAsync();
        });

        var repetido = LimiteFavorito.De(Actividad.Correr, LimitesPorActividad.Para(Actividad.Correr));
        repetido.LugarFavoritoId = lugar.Id;
        await Assert.ThrowsAsync<DbUpdateException>(() => api.ConBaseAsync(db =>
        {
            db.Add(repetido);
            return db.SaveChangesAsync();
        }));
    }
}

using AtmosAlert.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace AtmosAlert.Infrastructure.Persistence;

public class AtmosAlertDbContext(DbContextOptions<AtmosAlertDbContext> options) : DbContext(options)
{
    public DbSet<Usuario> Usuarios => Set<Usuario>();
    public DbSet<PerfilActividad> PerfilesActividad => Set<PerfilActividad>();
    public DbSet<LugarFavorito> LugaresFavoritos => Set<LugarFavorito>();
    public DbSet<LimiteFavorito> LimitesFavorito => Set<LimiteFavorito>();
    public DbSet<FotoPerfil> FotosPerfil => Set<FotoPerfil>();
    public DbSet<TokenRecuperacion> TokensRecuperacion => Set<TokenRecuperacion>();
    public DbSet<Consulta> Consultas => Set<Consulta>();
    public DbSet<Alerta> Alertas => Set<Alerta>();

    protected override void OnModelCreating(ModelBuilder modelBuilder) =>
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AtmosAlertDbContext).Assembly);
}

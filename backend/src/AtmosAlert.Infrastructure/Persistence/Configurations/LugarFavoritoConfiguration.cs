using AtmosAlert.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace AtmosAlert.Infrastructure.Persistence.Configurations;

public sealed class LugarFavoritoConfiguration : IEntityTypeConfiguration<LugarFavorito>
{
    public void Configure(EntityTypeBuilder<LugarFavorito> b)
    {
        b.ToTable("LugaresFavoritos");
        b.HasKey(l => l.Id);
        b.Property(l => l.Id).ValueGeneratedNever();
        b.Property(l => l.Nombre).IsRequired().HasMaxLength(LugarFavorito.NombreMaximo);
        b.HasOne<Usuario>().WithMany().HasForeignKey(l => l.UsuarioId).OnDelete(DeleteBehavior.Cascade);
        b.HasMany(l => l.Limites).WithOne().HasForeignKey(l => l.LugarFavoritoId).OnDelete(DeleteBehavior.Cascade);
        b.HasIndex(l => l.UsuarioId);
    }
}

public sealed class LimiteFavoritoConfiguration : IEntityTypeConfiguration<LimiteFavorito>
{
    public void Configure(EntityTypeBuilder<LimiteFavorito> b)
    {
        b.ToTable("LimitesFavorito");
        b.HasKey(l => new { l.LugarFavoritoId, l.Actividad });
        b.Property(l => l.Actividad).HasConversion<string>().HasMaxLength(30);
    }
}

using AtmosAlert.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace AtmosAlert.Infrastructure.Persistence.Configurations;

public sealed class FotoPerfilConfiguration : IEntityTypeConfiguration<FotoPerfil>
{
    public void Configure(EntityTypeBuilder<FotoPerfil> b)
    {
        b.ToTable("FotosPerfil");
        b.HasKey(f => f.UsuarioId);
        b.Property(f => f.UsuarioId).ValueGeneratedNever();
        b.Property(f => f.Contenido).IsRequired();
        b.HasOne<Usuario>().WithOne().HasForeignKey<FotoPerfil>(f => f.UsuarioId).OnDelete(DeleteBehavior.Cascade);
    }
}

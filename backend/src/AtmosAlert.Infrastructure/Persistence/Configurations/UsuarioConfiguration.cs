using AtmosAlert.Domain.Entities;
using AtmosAlert.Domain.ValueObjects;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace AtmosAlert.Infrastructure.Persistence.Configurations;

public sealed class UsuarioConfiguration : IEntityTypeConfiguration<Usuario>
{
    public void Configure(EntityTypeBuilder<Usuario> b)
    {
        b.ToTable("Usuarios");
        b.HasKey(u => u.Id);
        b.Property(u => u.Id).ValueGeneratedNever();
        b.Property(u => u.Email).IsRequired().HasMaxLength(Usuario.EmailMaximo);
        b.Property(u => u.PasswordHash).IsRequired().HasMaxLength(255);
        b.Property(u => u.CreadoEn).IsRequired();
        b.Property(u => u.Nombre).HasMaxLength(Usuario.NombreMaximo);
        b.Property(u => u.UnidadTemperatura).HasConversion<string>().HasMaxLength(1).HasDefaultValue(UnidadTemperatura.C);
        b.Property(u => u.VersionSesion).HasDefaultValue(0).IsRequired();
        b.HasIndex(u => u.Email).IsUnique();
    }
}

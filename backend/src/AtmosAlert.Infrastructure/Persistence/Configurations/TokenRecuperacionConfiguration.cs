using AtmosAlert.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace AtmosAlert.Infrastructure.Persistence.Configurations;

public sealed class TokenRecuperacionConfiguration : IEntityTypeConfiguration<TokenRecuperacion>
{
    public void Configure(EntityTypeBuilder<TokenRecuperacion> b)
    {
        b.ToTable("TokensRecuperacion");
        b.HasKey(t => t.Id);
        b.Property(t => t.Id).ValueGeneratedNever();
        b.Property(t => t.UsuarioId).IsRequired();
        b.Property(t => t.TokenHash).IsRequired().HasMaxLength(64);
        b.Property(t => t.CreadoEn).IsRequired();
        b.Property(t => t.ExpiraEn).IsRequired();
        b.Property(t => t.UsadoEn);
        b.Property(t => t.IntentosFallidos).HasDefaultValue(0).IsRequired();

        b.HasOne<Usuario>()
            .WithMany()
            .HasForeignKey(t => t.UsuarioId)
            .OnDelete(DeleteBehavior.Cascade);

        b.HasIndex(t => new { t.UsuarioId, t.UsadoEn });
    }
}

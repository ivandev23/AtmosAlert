namespace AtmosAlert.Domain.Entities;

/// <summary>Foto ya procesada (WebP de 256×256). Va aparte del usuario para no cargarla en cada consulta.</summary>
public class FotoPerfil
{
    public Guid UsuarioId { get; set; }
    public required byte[] Contenido { get; set; }
    public DateTimeOffset ActualizadaEn { get; set; }
}

namespace AtmosAlert.Domain.Entities;

public class LugarFavorito
{
    public Guid Id { get; set; }
    public Guid UsuarioId { get; set; }
    public required string Nombre { get; set; }
    public double Latitud { get; set; }
    public double Longitud { get; set; }
}

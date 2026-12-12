namespace AtmosAlert.Domain.Entities;

public class LugarFavorito
{
    public const int NombreMaximo = 80;

    public Guid Id { get; set; }
    public Guid UsuarioId { get; set; }
    public required string Nombre { get; set; }
    public double Latitud { get; set; }
    public double Longitud { get; set; }
    public DateTimeOffset CreadoEn { get; set; }
    public List<LimiteFavorito> Limites { get; set; } = [];
}

namespace AtmosAlert.Domain.Entities;

public class Consulta
{
    public Guid Id { get; set; }
    public Guid PerfilActividadId { get; set; }
    public Guid LugarFavoritoId { get; set; }
    public DateTimeOffset CreadaEn { get; set; }
}

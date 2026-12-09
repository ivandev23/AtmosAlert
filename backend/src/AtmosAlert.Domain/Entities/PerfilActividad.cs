namespace AtmosAlert.Domain.Entities;

public class PerfilActividad
{
    public Guid Id { get; set; }
    public Guid UsuarioId { get; set; }
    public required string Nombre { get; set; }
    public double LluviaMaximaPct { get; set; }
    public double VientoMaximoKmh { get; set; }
    public double TemperaturaMinimaC { get; set; }
    public double TemperaturaMaximaC { get; set; }
    public double UvMaximo { get; set; }
}

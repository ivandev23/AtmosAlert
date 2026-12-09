namespace AtmosAlert.Domain.Entities;

public class Alerta
{
    public Guid Id { get; set; }
    public Guid LugarFavoritoId { get; set; }
    public required string IdExterno { get; set; }
    public required string Evento { get; set; }
    public required string Severidad { get; set; }
    public DateTimeOffset Expira { get; set; }

    public bool EstaVigente(DateTimeOffset ahora) => Expira > ahora;
}

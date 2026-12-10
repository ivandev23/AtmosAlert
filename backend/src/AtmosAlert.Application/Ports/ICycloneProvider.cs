using AtmosAlert.Domain.Entities;

namespace AtmosAlert.Application.Ports;

public interface ICycloneProvider
{
    /// <summary>Ciclones tropicales con avisos recientes respecto de <paramref name="ahora"/>, en todo el mundo.</summary>
    Task<IReadOnlyList<CiclonTropical>> GetRecientesAsync(DateTimeOffset ahora, CancellationToken ct);
}

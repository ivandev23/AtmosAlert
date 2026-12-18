using AtmosAlert.Domain.Entities;

namespace AtmosAlert.Application.Ports;

public interface INoticiasProvider
{
    Task<CatalogoNoticias> ObtenerCatalogoAsync(CancellationToken ct);
}

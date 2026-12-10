namespace AtmosAlert.Application.Ports;

public sealed record LugarEncontrado(
    string Nombre,
    string Region,
    string Pais,
    string CodigoPais,
    double Latitud,
    double Longitud,
    string ZonaHoraria);

public interface IGeocodingProvider
{
    /// <summary>
    /// Busca lugares por nombre (opcionalmente filtrados por un código ISO alpha-2).
    /// Si el proveedor falla lanza una excepción; si no hay coincidencias devuelve una lista vacía.
    /// </summary>
    Task<IReadOnlyList<LugarEncontrado>> BuscarAsync(
        string consulta,
        string? codigoPais,
        int limite,
        CancellationToken ct);
}

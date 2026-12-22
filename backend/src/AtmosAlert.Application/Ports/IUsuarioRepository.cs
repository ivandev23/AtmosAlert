using AtmosAlert.Domain.Entities;

namespace AtmosAlert.Application.Ports;

public interface IUsuarioRepository
{
    /// <param name="emailNormalizado">Email ya en minúsculas (ver Usuario.NormalizarEmail).</param>
    Task<Usuario?> ObtenerPorEmailAsync(string emailNormalizado, CancellationToken ct);
    Task<Usuario?> ObtenerPorIdAsync(Guid id, CancellationToken ct);
    Task<int?> ObtenerVersionSesionAsync(Guid id, CancellationToken ct);

    /// <returns>true si se creó; false si el email ya existía (índice único).</returns>
    Task<bool> AgregarAsync(Usuario usuario, CancellationToken ct);

    /// <returns>false si el correo ya lo usa otra cuenta.</returns>
    Task<bool> ActualizarAsync(Usuario usuario, CancellationToken ct);
}

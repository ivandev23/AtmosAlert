using AtmosAlert.Domain.Entities;

namespace AtmosAlert.Application.Ports;

public interface ITokenRecuperacionRepository
{
    Task<TokenRecuperacion?> ObtenerActivoPorUsuarioAsync(Guid usuarioId, CancellationToken ct);

    /// <summary>Invalida códigos previos activos del usuario y registra el nuevo en una transacción.</summary>
    Task ReemplazarActivoAsync(TokenRecuperacion nuevoToken, CancellationToken ct);

    /// <summary>Incrementa el contador de intentos fallidos y bloquea el código al alcanzar el máximo.</summary>
    Task RegistrarIntentoFallidoAsync(Guid tokenId, DateTimeOffset ahora, CancellationToken ct);

    /// <summary>
    /// Marca el código (y cualquier otro previo) como usado, actualiza el PasswordHash del usuario
    /// e incrementa su VersionSesion de forma atómica.
    /// </summary>
    Task<bool> ConsumirYActualizarPasswordAsync(
        Guid usuarioId,
        Guid tokenId,
        string nuevoPasswordHash,
        DateTimeOffset ahora,
        CancellationToken ct);
}

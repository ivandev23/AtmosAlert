using AtmosAlert.Application.Ports;
using AtmosAlert.Domain.Entities;
using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Application.UseCases;

public sealed record Perfil(
    Guid Id, string Email, DateTimeOffset CreadoEn, string? Nombre, string UnidadTemperatura, string? FotoVersion);

public enum EstadoPerfil { Ok, UsuarioInexistente, DatosInvalidos, EmailDuplicado }

public sealed record ResultadoPerfil(
    EstadoPerfil Estado, Perfil? Perfil = null, Dictionary<string, string[]>? Errores = null);

public sealed class GestionarPerfil(IUsuarioRepository usuarios, IPasswordHasher hasher, IFotoPerfilRepository fotos)
{
    public async Task<Perfil?> ObtenerAsync(Guid usuarioId, CancellationToken ct)
    {
        if (await usuarios.ObtenerPorIdAsync(usuarioId, ct) is not { } u) return null;
        return Vista(u, await fotos.ObtenerActualizadaEnAsync(usuarioId, ct));
    }

    public async Task<ResultadoPerfil> ActualizarAsync(
        Guid usuarioId, string? nombre, string? email, string? unidad, string? passwordActual, CancellationToken ct)
    {
        var usuario = await usuarios.ObtenerPorIdAsync(usuarioId, ct);
        if (usuario is null) return new(EstadoPerfil.UsuarioInexistente);

        var errores = new Dictionary<string, string[]>();
        nombre = string.IsNullOrWhiteSpace(nombre) ? null : nombre.Trim();
        if (nombre?.Length > Usuario.NombreMaximo)
            errores["nombre"] = [$"El nombre no puede superar {Usuario.NombreMaximo} caracteres."];

        UnidadTemperatura? nuevaUnidad = unidad?.ToUpperInvariant() switch
        {
            "C" => UnidadTemperatura.C,
            "F" => UnidadTemperatura.F,
            _ => null,
        };
        if (nuevaUnidad is null) errores["unidadTemperatura"] = ["La unidad debe ser C o F."];

        var nuevoEmail = Usuario.NormalizarEmail(email);
        if (!Usuario.EmailEsValido(nuevoEmail))
            errores["email"] = ["Escribe un correo electrónico válido."];
        // El correo es la identidad de acceso: cambiarlo exige demostrar que se conoce la contraseña.
        else if (nuevoEmail != usuario.Email
                 && (string.IsNullOrEmpty(passwordActual) || !hasher.Verificar(usuario.PasswordHash, passwordActual)))
            errores["passwordActual"] = [string.IsNullOrEmpty(passwordActual)
                ? "Escribe tu contraseña actual para cambiar el correo."
                : "La contraseña actual no es correcta."];

        if (errores.Count > 0) return new(EstadoPerfil.DatosInvalidos, Errores: errores);

        usuario.Nombre = nombre;
        usuario.Email = nuevoEmail;
        usuario.UnidadTemperatura = nuevaUnidad!.Value;
        if (!await usuarios.ActualizarAsync(usuario, ct))
            return new(EstadoPerfil.EmailDuplicado);

        return new(EstadoPerfil.Ok, Vista(usuario, await fotos.ObtenerActualizadaEnAsync(usuarioId, ct)));
    }

    internal static Perfil Vista(Usuario u, DateTimeOffset? fotoActualizadaEn) =>
        new(u.Id, u.Email, u.CreadoEn, u.Nombre, u.UnidadTemperatura.ToString(),
            fotoActualizadaEn?.ToUnixTimeMilliseconds().ToString());
}

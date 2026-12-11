using AtmosAlert.Application.Ports;

namespace AtmosAlert.Application.UseCases;

public enum EstadoFoto
{
    Ok,
    ArchivoFaltante,
    DemasiadoGrande,
    FormatoNoPermitido,
    Ilegible,
    DemasiadosPixeles,
    UsuarioInexistente,
}

public sealed record ResultadoSubidaFoto(
    EstadoFoto Estado, Perfil? Perfil = null, string? MensajeError = null);

public sealed class GestionarFoto(
    IUsuarioRepository usuarios,
    IFotoPerfilRepository fotos,
    IProcesadorImagen procesador,
    TimeProvider reloj)
{
    public const long TamanoMaximoBytes = 2 * 1024 * 1024;

    public async Task<byte[]?> ObtenerAsync(Guid usuarioId, CancellationToken ct) =>
        (await fotos.ObtenerAsync(usuarioId, ct))?.Contenido;

    public async Task<ResultadoSubidaFoto> SubirAsync(Guid usuarioId, byte[]? bytes, CancellationToken ct)
    {
        if (bytes is null || bytes.Length == 0)
            return new(EstadoFoto.ArchivoFaltante, MensajeError: "Elige una imagen JPG, PNG o WebP.");

        if (bytes.Length > TamanoMaximoBytes)
            return new(EstadoFoto.DemasiadoGrande, MensajeError: "La foto no puede superar 2 MB.");

        var usuario = await usuarios.ObtenerPorIdAsync(usuarioId, ct);
        if (usuario is null) return new(EstadoFoto.UsuarioInexistente);

        var recorte = procesador.RecortarAvatar(bytes);
        if (!recorte.EsValida)
        {
            return recorte.Motivo switch
            {
                MotivoImagenInvalida.FormatoNoPermitido =>
                    new(EstadoFoto.FormatoNoPermitido, MensajeError: "Usa una imagen JPG, PNG o WebP."),
                MotivoImagenInvalida.DemasiadosPixeles =>
                    new(EstadoFoto.DemasiadosPixeles, MensajeError: "La imagen supera el máximo de 25 megapíxeles."),
                _ => new(EstadoFoto.Ilegible, MensajeError: "No pudimos leer esa imagen. Prueba con otro archivo."),
            };
        }

        var ahora = reloj.GetUtcNow();
        var actualizadaEn = await fotos.GuardarAsync(usuarioId, recorte.Webp!, ahora, ct);
        return new(EstadoFoto.Ok, GestionarPerfil.Vista(usuario, actualizadaEn));
    }

    public Task EliminarAsync(Guid usuarioId, CancellationToken ct) =>
        fotos.EliminarAsync(usuarioId, ct);
}

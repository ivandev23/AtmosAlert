namespace AtmosAlert.Application.Ports;

public enum MotivoImagenInvalida { FormatoNoPermitido, Ilegible, DemasiadosPixeles }

public sealed record ResultadoImagen(bool EsValida, byte[]? Webp = null, MotivoImagenInvalida? Motivo = null);

public interface IProcesadorImagen
{
    ResultadoImagen RecortarAvatar(byte[] bytes);
}

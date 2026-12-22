namespace AtmosAlert.Application.Ports;

public sealed record ResultadoLimite(bool Permitido, int ReintentarEnSegundos = 0);

public interface ILimitadorRecuperacion
{
    ResultadoLimite VerificarSolicitud(string? emailNormalizado, string? ip);
    ResultadoLimite VerificarIntentoRestablecimiento(string? emailNormalizado, string? ip);
}

namespace AtmosAlert.Application.Ports;

public interface IServicioCorreo
{
    Task EnviarCodigoRecuperacionAsync(string emailDestino, string codigo, TimeSpan vigencia, CancellationToken ct);
}

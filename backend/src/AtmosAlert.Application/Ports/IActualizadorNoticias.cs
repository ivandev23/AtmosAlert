namespace AtmosAlert.Application.Ports;

/// <summary>Solo el proceso de fondo puede iniciar consultas a las fuentes.</summary>
public interface IActualizadorNoticias
{
    Task ActualizarAsync(CancellationToken ct);
}

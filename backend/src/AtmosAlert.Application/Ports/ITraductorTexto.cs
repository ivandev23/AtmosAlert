namespace AtmosAlert.Application.Ports;

/// <summary>Puerto de traducción automática de texto meteorológico libre (inglés → español).</summary>
public interface ITraductorTexto
{
    Task<string> TraducirAsync(string textoEn, CancellationToken ct);
}

public sealed record TextoTraducido(string Texto, bool EsAutomatica, bool Fallo);

/// <summary>Orquesta normalización, caché por id de alerta, conversión de unidades y fallback seguro.</summary>
public interface IServicioTraduccionAlertas
{
    Task<TextoTraducido> TraducirCampoAsync(string alertaId, string campo, string? textoOriginal, CancellationToken ct);
}

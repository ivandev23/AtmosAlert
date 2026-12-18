namespace AtmosAlert.Domain.Entities;

/// <summary>Alerta meteorológica consultada a un proveedor. No está ligada a un lugar favorito.</summary>
public sealed record AlertaClima(
    string Evento,
    string Severidad,
    string Titular,
    string Zona,
    DateTimeOffset? Inicio,
    DateTimeOffset Expira,
    string Categoria = "general",
    string? Descripcion = null,
    string? Recomendacion = null,
    string IdAlerta = "",
    string Tipo = "general",
    string Urgencia = "Desconocida",
    string Certeza = "Desconocida",
    string? EventoOriginal = null,
    string? TitularOriginal = null,
    string? DescripcionOriginal = null,
    string? InstruccionOriginal = null,
    bool TraduccionAutomatica = false,
    bool TraduccionFallida = false,
    string? ZonaHorariaNws = null,
    double? Latitud = null,
    double? Longitud = null)
{
    /// <summary>Vigente en este instante.</summary>
    public bool EstaVigente(DateTimeOffset ahora) => Expira > ahora && (Inicio is null || Inicio <= ahora);

    /// <summary>
    /// Afecta a la fecha local indicada. Se compara con la fecha en el huso de la propia alerta,
    /// y solo cuenta si todavía no ha vencido.
    /// </summary>
    public bool AfectaFecha(DateOnly fecha, DateTimeOffset ahora)
    {
        if (Expira <= ahora) return false;
        var fin = DateOnly.FromDateTime(Expira.DateTime);
        var inicio = Inicio is null ? DateOnly.MinValue : DateOnly.FromDateTime(Inicio.Value.DateTime);
        return inicio <= fecha && fecha <= fin;
    }
}

public enum EstadoAlertas { Ok, SinCobertura, NoDisponible }

public sealed record ResultadoAlertas(EstadoAlertas Estado, IReadOnlyList<AlertaClima> Alertas)
{
    public static ResultadoAlertas Ok(IReadOnlyList<AlertaClima> alertas) => new(EstadoAlertas.Ok, alertas);
    public static ResultadoAlertas SinCobertura() => new(EstadoAlertas.SinCobertura, []);
    public static ResultadoAlertas NoDisponible() => new(EstadoAlertas.NoDisponible, []);
}

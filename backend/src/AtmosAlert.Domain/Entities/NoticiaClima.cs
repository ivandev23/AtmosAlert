namespace AtmosAlert.Domain.Entities;

public enum EstadoNoticias { Ok, CacheRespaldo, NoDisponible }

public sealed record NoticiaClima(
    string Id,
    string Titulo,
    string Descripcion,
    string Enlace,
    string Fuente,
    string FuenteId,
    DateTimeOffset PublicadaEn,
    string Tema,
    string? ImagenUrl = null);

public sealed record CatalogoNoticias(
    EstadoNoticias Estado,
    IReadOnlyList<NoticiaClima> Noticias);

public sealed record ResultadoNoticias(
    EstadoNoticias Estado,
    IReadOnlyList<NoticiaClima> Noticias,
    int Total,
    int Pagina,
    int Limite,
    IReadOnlyList<string> FuentesDisponibles,
    IReadOnlyList<string> TemasDisponibles);

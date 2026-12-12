namespace AtmosAlert.Api.Contracts;

public sealed record LimiteRequest(
    string? Actividad,
    double? LluviaMaximaPct,
    double? VientoMaximoKmh,
    double? TemperaturaMinimaC,
    double? TemperaturaMaximaC,
    double? UvMaximo);

public sealed record FavoritoRequest(
    string? Nombre,
    double? Latitud,
    double? Longitud,
    List<LimiteRequest>? Actividades);

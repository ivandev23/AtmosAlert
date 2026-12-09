namespace AtmosAlert.Domain.ValueObjects;

public readonly record struct DatosDia(
    double ProbabilidadLluviaPct,
    double TemperaturaMinC,
    double TemperaturaMaxC,
    double VientoKmh,
    double Uv);

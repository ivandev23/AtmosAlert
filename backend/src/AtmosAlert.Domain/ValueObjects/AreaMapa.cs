namespace AtmosAlert.Domain.ValueObjects;

/// <summary>Rectángulo visible del mapa en grados (sin cruzar el antimeridiano).</summary>
public readonly record struct AreaMapa(double Norte, double Sur, double Este, double Oeste);

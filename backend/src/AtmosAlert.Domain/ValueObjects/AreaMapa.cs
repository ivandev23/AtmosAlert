namespace AtmosAlert.Domain.ValueObjects;

/// <summary>
/// Rectángulo visible del mapa en grados. Como el mapa se repite hacia los lados, Este y Oeste
/// pueden salir de ±180 (por ejemplo 150 a 230 al mirar el Pacífico); el ancho nunca pasa de 360.
/// </summary>
public readonly record struct AreaMapa(double Norte, double Sur, double Este, double Oeste);

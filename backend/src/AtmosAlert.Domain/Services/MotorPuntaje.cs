namespace AtmosAlert.Domain.Services;

public enum Recomendacion { NoConviene, ConPrecaucion, Conviene }

public static class MotorPuntaje
{
    // Umbrales propuestos en la presentación. Falta calcular el puntaje con
    // los pesos: lluvia 40, temperatura 30, viento 20, UV 10.
    public static Recomendacion Clasificar(int puntaje, bool hayAlertaVigente)
    {
        if (hayAlertaVigente || puntaje < 50) return Recomendacion.NoConviene;
        return puntaje < 70 ? Recomendacion.ConPrecaucion : Recomendacion.Conviene;
    }
}

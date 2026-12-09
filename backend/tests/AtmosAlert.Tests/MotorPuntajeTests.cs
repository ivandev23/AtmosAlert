using AtmosAlert.Domain.Services;

namespace AtmosAlert.Tests;

public class MotorPuntajeTests
{
    [Theory]
    [InlineData(70, false, Recomendacion.Conviene)]
    [InlineData(69, false, Recomendacion.ConPrecaucion)]
    [InlineData(49, false, Recomendacion.NoConviene)]
    [InlineData(95, true, Recomendacion.NoConviene)]
    public void Clasifica_segun_puntaje_y_alertas(int puntaje, bool alerta, Recomendacion esperada) =>
        Assert.Equal(esperada, MotorPuntaje.Clasificar(puntaje, alerta));
}

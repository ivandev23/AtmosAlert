using AtmosAlert.Domain.Services;
using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Tests;

public class MotorPuntajeTests
{
    private static readonly LimitesActividad Limites = new(30, 25, 8, 24, 6);

    [Theory]
    [InlineData(70, false, Recomendacion.Conviene)]
    [InlineData(69, false, Recomendacion.ConPrecaucion)]
    [InlineData(50, false, Recomendacion.ConPrecaucion)]
    [InlineData(49, false, Recomendacion.NoConviene)]
    [InlineData(95, true, Recomendacion.NoConviene)]
    public void Clasifica_segun_puntaje_y_alertas(int puntaje, bool alerta, Recomendacion esperada) =>
        Assert.Equal(esperada, MotorPuntaje.Clasificar(puntaje, alerta));

    [Fact]
    public void Pesos_suman_100() =>
        Assert.Equal(100, MotorPuntaje.PesoLluvia + MotorPuntaje.PesoTemperatura + MotorPuntaje.PesoViento + MotorPuntaje.PesoUv);

    [Fact]
    public void Dentro_de_limites_suma_100()
    {
        var r = MotorPuntaje.Calcular(new DatosDia(10, 12, 20, 10, 3), Limites);
        Assert.Equal(100, r.Puntaje);
        Assert.Equal(40, r.PuntosLluvia);
        Assert.Equal(30, r.PuntosTemperatura);
        Assert.Equal(20, r.PuntosViento);
        Assert.Equal(10, r.PuntosUv);
        Assert.Single(r.Motivos);
    }

    [Fact]
    public void Limite_exacto_cuenta_como_dentro()
    {
        var r = MotorPuntaje.Calcular(new DatosDia(30, 8, 24, 25, 6), Limites);
        Assert.Equal(100, r.Puntaje);
    }

    [Fact]
    public void Lluvia_baja_linealmente_hasta_cero_en_100_por_ciento()
    {
        // límite 30 -> 100: a mitad de camino (65 %) el factor es 0,5 => 20 puntos
        Assert.Equal(20, MotorPuntaje.Calcular(new DatosDia(65, 12, 20, 10, 3), Limites).PuntosLluvia);
        Assert.Equal(0, MotorPuntaje.Calcular(new DatosDia(100, 12, 20, 10, 3), Limites).PuntosLluvia);
    }

    [Fact]
    public void Viento_fuera_de_limite_baja_linealmente()
    {
        // tolerancia 30 km/h: 25 + 15 = 40 => factor 0,5 => 10 puntos; 55+ => 0
        Assert.Equal(10, MotorPuntaje.Calcular(new DatosDia(0, 12, 20, 40, 3), Limites).PuntosViento);
        Assert.Equal(0, MotorPuntaje.Calcular(new DatosDia(0, 12, 20, 80, 3), Limites).PuntosViento);
    }

    [Fact]
    public void Temperatura_usa_el_peor_extremo()
    {
        // máxima 29 (5 sobre 24) => factor 0,5 => 15 puntos
        var calor = MotorPuntaje.Calcular(new DatosDia(0, 12, 29, 10, 3), Limites);
        Assert.Equal(15, calor.PuntosTemperatura);
        // mínima 3 (5 bajo 8) => 15 puntos
        var frio = MotorPuntaje.Calcular(new DatosDia(0, 3, 20, 10, 3), Limites);
        Assert.Equal(15, frio.PuntosTemperatura);
        Assert.Contains(frio.Motivos, m => m.Contains("Mínima"));
    }

    [Fact]
    public void Uv_alto_resta_y_explica()
    {
        var r = MotorPuntaje.Calcular(new DatosDia(0, 12, 20, 10, 11), Limites);
        Assert.Equal(0, r.PuntosUv);
        Assert.Contains(r.Motivos, m => m.Contains("UV"));
    }

    [Fact]
    public void Puntaje_nunca_sale_de_0_a_100()
    {
        var peor = MotorPuntaje.Calcular(new DatosDia(100, -30, 60, 200, 15), Limites);
        Assert.Equal(0, peor.Puntaje);
    }

    [Theory]
    [InlineData("correr", true)]
    [InlineData("MOTO", true)]
    [InlineData("picnic", true)]
    [InlineData("viaje", true)]
    [InlineData("", false)]
    [InlineData(null, false)]
    [InlineData("volar", false)]
    [InlineData("1", false)]
    public void Parsea_actividad(string? texto, bool valida) =>
        Assert.Equal(valida, LimitesPorActividad.TryParse(texto, out _));

    [Theory]
    [InlineData(Actividad.Correr)]
    [InlineData(Actividad.Moto)]
    [InlineData(Actividad.Picnic)]
    [InlineData(Actividad.Viaje)]
    public void Toda_actividad_tiene_limites(Actividad a) => Assert.NotNull(LimitesPorActividad.Para(a));
}

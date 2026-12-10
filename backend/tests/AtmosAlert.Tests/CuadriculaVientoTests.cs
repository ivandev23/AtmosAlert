using AtmosAlert.Domain.Services;
using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Tests;

public class CuadriculaVientoTests
{
    [Theory]
    [InlineData(50, 24, -66, -125)]   // EE. UU. continental
    [InlineData(90, -90, 180, -180)]  // mundo entero
    [InlineData(37.8, 37.6, -97.2, -97.5)] // una ciudad
    [InlineData(0.3, 0.1, 0.7, 0.1)]  // valores que dan errores de redondeo en coma flotante
    public void Nunca_supera_el_maximo_ni_queda_vacia(double n, double s, double e, double o)
    {
        var c = CuadriculaViento.Calcular(new AreaMapa(n, s, e, o));

        Assert.InRange(c.Puntos.Count, 1, CuadriculaViento.MaximoPuntos);
        Assert.All(c.Puntos, p =>
        {
            Assert.InRange(p.Latitud, s, n);
            Assert.InRange(p.Longitud, o, e);
        });
        Assert.Equal(c.Puntos.Count, c.Puntos.Distinct().Count());
    }

    [Fact]
    public void Usa_el_paso_mas_fino_que_cabe()
    {
        // 10° × 10°: con 1° salen 11 × 11 = 121 (> 100); con 2° salen 6 × 6 = 36.
        var c = CuadriculaViento.Calcular(new AreaMapa(40, 30, -90, -100));

        Assert.Equal(2, c.PasoGrados);
        Assert.Equal(36, c.Puntos.Count);
        Assert.Contains(new GeoPoint(30, -100), c.Puntos);
        Assert.Contains(new GeoPoint(40, -90), c.Puntos);
    }

    [Fact]
    public void Los_puntos_caen_en_multiplos_del_paso_para_reutilizar_la_cache()
    {
        var a = CuadriculaViento.Calcular(new AreaMapa(40.3, 30.3, -90.3, -100.3));
        var b = CuadriculaViento.Calcular(new AreaMapa(40.7, 30.7, -89.7, -99.7));

        Assert.Equal(a.PasoGrados, b.PasoGrados);
        Assert.All(a.Puntos.Concat(b.Puntos), p =>
        {
            Assert.Equal(0, Math.Round(p.Latitud / a.PasoGrados, 6) % 1);
            Assert.Equal(0, Math.Round(p.Longitud / a.PasoGrados, 6) % 1);
        });
        // Al desplazar el mapa medio grado la mayoría de los puntos se repite.
        Assert.True(a.Puntos.Intersect(b.Puntos).Count() >= a.Puntos.Count / 2);
    }

    [Fact]
    public void Respeta_un_maximo_menor_para_pantallas_chicas()
    {
        var c = CuadriculaViento.Calcular(new AreaMapa(50, 24, -66, -125), maxPuntos: 20);
        Assert.InRange(c.Puntos.Count, 1, 20);
    }

    [Fact]
    public void Area_mas_chica_que_el_paso_usa_el_centro()
    {
        var c = CuadriculaViento.Calcular(new AreaMapa(37.612, 37.601, -97.301, -97.312));

        var p = Assert.Single(c.Puntos);
        Assert.Equal(37.6065, p.Latitud, 4);
        Assert.Equal(-97.3065, p.Longitud, 4);
    }
}

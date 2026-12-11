using AtmosAlert.Domain.Services;
using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Tests;

public class ValidacionFavoritoTests
{
    private static ActividadEntrada ActValida(string? act = "correr") =>
        new(act, 30, 25, 8, 24, 6);

    [Fact]
    public void Valores_en_los_extremos_validos_pasan()
    {
        var (ok1, err1) = ValidacionFavorito.Validar(
            "A", -90, -180, [new("correr", 0, 0, -40, 55, 0)]);
        Assert.NotNull(ok1);
        Assert.Empty(err1);
        Assert.Equal("A", ok1.Nombre);
        Assert.Single(ok1.Limites);
        Assert.Equal(Actividad.Correr, ok1.Limites[0].Actividad);

        var (ok2, err2) = ValidacionFavorito.Validar(
            new string('x', 80), 90, 180, [new("ciclismo", 100, 150, -40, 55, 15)]);
        Assert.NotNull(ok2);
        Assert.Empty(err2);
    }

    [Theory]
    [InlineData(null, "nombre")]
    [InlineData("   ", "nombre")]
    [InlineData("aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", "nombre")]
    public void Nombre_invalido_da_error_en_nombre(string? nombre, string campo)
    {
        var (ok, err) = ValidacionFavorito.Validar(nombre, 10, 10, [ActValida()]);
        Assert.Null(ok);
        Assert.True(err.ContainsKey(campo));
    }

    [Theory]
    [InlineData(null, 0d, "latitud")]
    [InlineData(-90.01, 0d, "latitud")]
    [InlineData(90.01, 0d, "latitud")]
    [InlineData(0d, null, "longitud")]
    [InlineData(0d, -180.01, "longitud")]
    [InlineData(0d, 180.01, "longitud")]
    public void Coordenadas_fuera_de_rango_o_ausentes_dan_error(double? lat, double? lon, string campo)
    {
        var (ok, err) = ValidacionFavorito.Validar("Parque", lat, lon, [ActValida()]);
        Assert.Null(ok);
        Assert.True(err.ContainsKey(campo));
    }

    [Fact]
    public void Sin_actividades_da_error_en_actividades()
    {
        var (ok1, err1) = ValidacionFavorito.Validar("Parque", 10, 10, null);
        Assert.Null(ok1);
        Assert.True(err1.ContainsKey("actividades"));

        var (ok2, err2) = ValidacionFavorito.Validar("Parque", 10, 10, []);
        Assert.Null(ok2);
        Assert.True(err2.ContainsKey("actividades"));
    }

    [Fact]
    public void Actividad_desconocida_o_repetida_da_error()
    {
        var (ok1, err1) = ValidacionFavorito.Validar("Parque", 10, 10, [ActValida("volar")]);
        Assert.Null(ok1);
        Assert.True(err1.ContainsKey("actividades[0].actividad"));

        var (ok2, err2) = ValidacionFavorito.Validar("Parque", 10, 10, [ActValida("correr"), ActValida("CORRER")]);
        Assert.Null(ok2);
        Assert.True(err2.ContainsKey("actividades[1].actividad"));
    }

    [Theory]
    [InlineData(-0.1, 25d, 8d, 24d, 6d, "actividades[0].lluviaMaximaPct")]
    [InlineData(100.1, 25d, 8d, 24d, 6d, "actividades[0].lluviaMaximaPct")]
    [InlineData(null, 25d, 8d, 24d, 6d, "actividades[0].lluviaMaximaPct")]
    [InlineData(30d, -0.1, 8d, 24d, 6d, "actividades[0].vientoMaximoKmh")]
    [InlineData(30d, 150.1, 8d, 24d, 6d, "actividades[0].vientoMaximoKmh")]
    [InlineData(30d, null, 8d, 24d, 6d, "actividades[0].vientoMaximoKmh")]
    [InlineData(30d, 25d, -40.1, 24d, 6d, "actividades[0].temperaturaMinimaC")]
    [InlineData(30d, 25d, 55.1, 55.2, 6d, "actividades[0].temperaturaMinimaC")]
    [InlineData(30d, 25d, null, 24d, 6d, "actividades[0].temperaturaMinimaC")]
    [InlineData(30d, 25d, 8d, 55.1, 6d, "actividades[0].temperaturaMaximaC")]
    [InlineData(30d, 25d, 8d, null, 6d, "actividades[0].temperaturaMaximaC")]
    [InlineData(30d, 25d, 20d, 20d, 6d, "actividades[0].temperaturaMinimaC")]
    [InlineData(30d, 25d, 21d, 20d, 6d, "actividades[0].temperaturaMinimaC")]
    [InlineData(30d, 25d, 8d, 24d, -0.1, "actividades[0].uvMaximo")]
    [InlineData(30d, 25d, 8d, 24d, 15.1, "actividades[0].uvMaximo")]
    [InlineData(30d, 25d, 8d, 24d, null, "actividades[0].uvMaximo")]
    public void Umbrales_fuera_de_rango_o_min_no_menor_que_max_dan_error(
        double? lluvia, double? viento, double? tMin, double? tMax, double? uv, string claveEsperada)
    {
        var entrada = new ActividadEntrada("correr", lluvia, viento, tMin, tMax, uv);
        var (ok, err) = ValidacionFavorito.Validar("Parque", 10, 10, [entrada]);
        Assert.Null(ok);
        Assert.True(err.ContainsKey(claveEsperada), $"se esperaba error en {claveEsperada}");
    }
}

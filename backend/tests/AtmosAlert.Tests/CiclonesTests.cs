using AtmosAlert.Application.Ports;
using AtmosAlert.Application.UseCases;
using AtmosAlert.Domain.Entities;
using AtmosAlert.Domain.Services;
using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Tests;

public class CiclonesTests
{
    private static readonly DateTimeOffset Ahora = new(2026, 10, 20, 12, 0, 0, TimeSpan.Zero);

    [Theory]
    [InlineData(50, CategoriaCiclon.DepresionTropical)]
    [InlineData(63, CategoriaCiclon.TormentaTropical)]
    [InlineData(118, CategoriaCiclon.TormentaTropical)]
    [InlineData(119, CategoriaCiclon.Categoria1)]
    [InlineData(160, CategoriaCiclon.Categoria2)]
    [InlineData(200, CategoriaCiclon.Categoria3)]
    [InlineData(230, CategoriaCiclon.Categoria4)]
    [InlineData(252, CategoriaCiclon.Categoria5)]
    public void Clasifica_con_Saffir_Simpson(double kmh, CategoriaCiclon esperada) =>
        Assert.Equal(esperada, ClasificacionCiclon.Categoria(kmh));

    private static PuntoTrayectoria P(int horas, double kmh, bool pronostico = false) =>
        new(new GeoPoint(20 + horas / 24.0, -60 - horas / 24.0), Ahora.AddHours(horas), kmh, null, null, pronostico);

    private static CiclonTropical Ciclon(string id, params PuntoTrayectoria[] puntos) =>
        new(id, id, "NHC", NivelAlertaCiclon.Verde, puntos, [], null);

    private sealed class FakeCiclones(params CiclonTropical[] lista) : ICycloneProvider
    {
        public Task<IReadOnlyList<CiclonTropical>> GetRecientesAsync(DateTimeOffset ahora, CancellationToken ct) =>
            Task.FromResult<IReadOnlyList<CiclonTropical>>(lista);
    }

    [Fact]
    public void La_posicion_actual_es_el_ultimo_aviso_observado_no_el_pronostico()
    {
        var c = Ciclon("a", P(-12, 100), P(-6, 130), P(12, 160, pronostico: true));
        Assert.Equal(130, c.Actual!.VientoKmh);
        Assert.Equal(CategoriaCiclon.Categoria1, c.Actual.Categoria);
        Assert.Single(c.Pronosticados);
    }

    [Fact]
    public async Task Solo_devuelve_activos_ordenados_por_intensidad()
    {
        var debil = Ciclon("debil", P(-6, 70));
        var fuerte = Ciclon("fuerte", P(-3, 200));
        var viejo = Ciclon("viejo", P(-48, 250)); // sin avisos en 24 h
        var r = await new ConsultarCiclones(new FakeCiclones(debil, viejo, fuerte)).EjecutarAsync(Ahora, default);

        Assert.Equal(["fuerte", "debil"], r.Select(c => c.Id));
    }

    [Fact]
    public void Revisar_una_fecha_pasada_quita_avisos_posteriores_y_su_pronostico()
    {
        var c = Ciclon("a", P(-6, 100), P(6, 150), P(30, 180, pronostico: true));
        var recortado = ConsultarCiclones.HastaAhora(c, Ahora);

        Assert.Equal(100, recortado.Actual!.VientoKmh);
        Assert.Empty(recortado.Pronosticados);
    }
}

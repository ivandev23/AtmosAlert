using AtmosAlert.Application.Ports;
using AtmosAlert.Application.UseCases;
using AtmosAlert.Domain.ValueObjects;

namespace AtmosAlert.Tests;

public class VientoVueltaAlMundoTests
{
    private sealed class FakeViento : IWindProvider
    {
        public List<GeoPoint> Pedidos { get; } = [];

        public Task<IReadOnlyList<VientoPunto>> GetCurrentWindAsync(IReadOnlyList<GeoPoint> puntos, CancellationToken ct)
        {
            Pedidos.AddRange(puntos);
            return Task.FromResult<IReadOnlyList<VientoPunto>>(
                puntos.Select(p => new VientoPunto(p, 10, 90, null, DateTimeOffset.UnixEpoch)).ToList());
        }
    }

    [Theory]
    [InlineData(190, -170)]
    [InlineData(-190, 170)]
    [InlineData(180, -180)]
    [InlineData(540, -180)]
    [InlineData(-75, -75)]
    public void Normaliza_la_longitud(double lon, double esperada) =>
        Assert.Equal(esperada, ConsultarViento.Normalizar(new GeoPoint(0, lon)).Longitud);

    [Fact]
    public async Task Al_mirar_el_pacifico_consulta_normalizado_y_devuelve_en_la_posicion_del_mapa()
    {
        var fake = new FakeViento();
        // De 150° a 230° (el Pacífico visto "a la derecha" de Asia).
        var r = await new ConsultarViento(fake).EjecutarAsync(new AreaMapa(30, 10, 230, 150), 100, default);

        Assert.All(fake.Pedidos, p => Assert.InRange(p.Longitud, -180, 180));
        Assert.Contains(r.Puntos, p => p.Punto.Longitud > 180);
        Assert.All(r.Puntos, p => Assert.InRange(p.Punto.Longitud, 150, 230));
        Assert.Equal(fake.Pedidos.Count, fake.Pedidos.Distinct().Count());
    }
}
